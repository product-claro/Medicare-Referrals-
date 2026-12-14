import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildReferralTemplate, eventNameSchema, parseReferralWorkbook } from "./import";
import { createReferralSchema } from "./schemas";

async function workbook(rows: unknown[][]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sh = wb.addWorksheet("Prospectos");
  sh.addRow(["Nombre", "Apellido", "Teléfono", "Dirección", "Apto", "Ciudad", "Estado", "Código postal"]);
  for (const r of rows) sh.addRow(r);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe("carga de prospectos de un evento", () => {
  it("la plantilla se puede leer de vuelta y su fila de ejemplo es valida", async () => {
    const rows = await parseReferralWorkbook(await buildReferralTemplate());
    expect(rows).toHaveLength(1);
    expect(createReferralSchema.safeParse({ ...rows[0]!.raw, event_name: "Feria" }).success).toBe(true);
  });

  it("ignora filas vacias, completa el codigo postal y pone FL por defecto", async () => {
    const buf = await workbook([
      ["Luis", "Mora", 3055550123, "10 Ocean Dr", null, "Miami", null, 3301],
      [],
      ["Eva", "Ruiz", "(786) 555-0101", "5 Palm Ave", "Unit 2", "Hialeah", "fl", "33010"],
    ]);
    const rows = await parseReferralWorkbook(buf);
    expect(rows.map((r) => r.excelRow)).toEqual([2, 4]);
    expect(rows[0]!.raw).toMatchObject({ state: "FL", zip_code: "03301", phone: "3055550123" });
    expect(rows[1]!.raw).toMatchObject({ state: "FL", address_line2: "Unit 2" });
    expect(createReferralSchema.safeParse({ ...rows[1]!.raw, event_name: "Feria" }).success).toBe(true);
  });

  it("rechaza un archivo sin filas y un nombre de evento con MBI", async () => {
    await expect(parseReferralWorkbook(await workbook([]))).rejects.toMatchObject({ code: "no_rows" });
    expect(eventNameSchema.safeParse("Feria 1EG4-TE5-MK73").success).toBe(false);
    expect(eventNameSchema.safeParse("Feria de salud Hialeah").success).toBe(true);
  });
});
