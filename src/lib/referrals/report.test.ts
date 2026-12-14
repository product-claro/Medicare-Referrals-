import { describe, expect, it } from "vitest";
import es from "@/i18n/dictionaries/es.json";
import en from "@/i18n/dictionaries/en.json";
import { formatStamp, reportHeaders, reportQuerySchema, reportRow } from "./report";
import type { ReferralRow } from "./scope";

const TZ = "America/New_York";

function row(over: Partial<ReferralRow> = {}): ReferralRow {
  return {
    id: "11111111-1111-1111-1111-111111111111",
    refNumber: 42n,
    clinicId: "c",
    firstName: "Ana",
    lastName: "Pérez",
    phone: "+13055550100",
    addressLine1: "123 Main St",
    addressLine2: "Apt 4",
    city: "Miami",
    state: "FL",
    zipCode: "33101",
    eventName: "Feria Hialeah",
    status: "inscrito",
    producerId: "p",
    contactAttempts: 3,
    closeReasonCode: "inscrito_en_plan",
    closeReasonDetail: null,
    planName: "Plan X",
    enrollmentDate: new Date("2026-11-24T00:00:00Z"),
    effectiveDate: new Date("2026-12-01T00:00:00Z"),
    createdByUserId: "u",
    createdAt: new Date("2026-11-20T15:30:00Z"),
    assignedByUserId: "m",
    assignedAt: new Date("2026-11-21T14:00:00Z"),
    closedByUserId: "pu",
    closedAt: new Date("2026-11-24T16:00:00Z"),
    updatedAt: new Date("2026-11-24T16:00:00Z"),
    version: 4,
    clinic: { id: "c", name: "Clínica Norte" },
    producer: { id: "p", fullName: "Daniela C", producerType: "independiente", phone: null },
    createdBy: { id: "u", fullName: "Coordinadora Norte" },
    assignedBy: { id: "m", fullName: "Dave" },
    closedBy: { id: "pu", fullName: "Daniela C" },
    ...over,
  } as ReferralRow;
}

const reasons = new Map([["no_interesado", { label_es: "No le interesa", label_en: "Not interested" }]]);

describe("reporte de referidos", () => {
  it("formatea fechas en la zona de la app", () => {
    expect(formatStamp(new Date("2026-11-20T15:30:00Z"), TZ)).toBe("2026-11-20 10:30");
    expect(formatStamp(null, TZ)).toBe("");
  });

  it("una fila por referido, alineada con los encabezados e incluye quien registro", () => {
    const r = reportRow(row(), es, "es", reasons, TZ);
    expect(r).toHaveLength(reportHeaders(es.master.report).length);
    expect(r.slice(0, 4)).toEqual(["R-000042", "2026-11-20 10:30", "Clínica Norte", "Coordinadora Norte"]);
    expect(r).toContain("Inscrito");
    expect(r).toContain("Plan X");
    expect(r[7]).toBe("123 Main St, Apt 4, Miami, FL 33101");
    expect(r[8]).toBe("Feria Hialeah");
    expect(r[13]).toBe(3);
    // El motivo solo aplica a no inscritos (el automatico de inscrito no se muestra).
    expect(r[17]).toBe("");
  });

  it("no inscrito muestra el motivo en el idioma pedido; nuevo sin productor ni intentos", () => {
    const ni = row({ status: "no_inscrito", closeReasonCode: "no_interesado", planName: null });
    expect(reportRow(ni, en, "en", reasons, TZ)[17]).toBe("Not interested");
    const nuevo = row({ status: "nuevo", producer: null, assignedAt: null, contactAttempts: 0 });
    const r = reportRow(nuevo, es, "es", reasons, TZ);
    expect(r[10]).toBe("");
    expect(r[13]).toBe("");
  });

  it("valida los filtros y rechaza llaves desconocidas", () => {
    expect(reportQuerySchema.safeParse({ from: "2026-11-01", to: "2026-11-30" }).success).toBe(true);
    expect(reportQuerySchema.safeParse({ from: "2026-11-30", to: "2026-11-01" }).success).toBe(false);
    expect(reportQuerySchema.safeParse({ mbi: "x" }).success).toBe(false);
    expect(reportQuerySchema.safeParse({ page: "2" }).success).toBe(false);
  });
});
