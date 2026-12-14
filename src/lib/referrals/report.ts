import ExcelJS from "exceljs";
import { z } from "zod";
import { prisma } from "../db";
import { ApiError } from "../errors";
import { appTimezone, createdAtRange, dateToYmd } from "../dates";
import type { AuthSession } from "../auth/guard";
import type { Dictionary } from "@/i18n/t";
import type { Locale } from "@/i18n/config";
import { referralInclude, scoped, type ReferralRow } from "./scope";
import { refCode } from "./serialize";
import { loadReasons } from "./service";
import { ALL_STATUSES } from "./transitions";
import { uuid, ymd } from "./schemas";
import { addressFromRow, formatAddress } from "../address";

// Reporte descargable de referidos. Mismos filtros que la lista, sin paginar, con el alcance del rol
// (scoped): el maestro ve todos; el productor solo los suyos. Para el productor las fechas filtran por
// fecha de asignacion (igual que su panel de estadisticas); para el maestro, por fecha de registro.
// Los filtros no son sensibles (estado, clinica, productor, fechas): viajan en la URL igual que en la lista.

export const MAX_REPORT_ROWS = 10_000;

export const reportQuerySchema = z
  .object({
    status: z.enum(ALL_STATUSES).optional(),
    clinic_id: uuid.optional(),
    producer_id: uuid.optional(),
    from: ymd.optional(),
    to: ymd.optional(),
  })
  .strict()
  .refine((q) => !q.from || !q.to || q.from <= q.to, { message: "invalid_range", path: ["to"] });
export type ReportQuery = z.infer<typeof reportQuerySchema>;

type ReportText = Dictionary["master"]["report"];

/** 'YYYY-MM-DD HH:mm' en la zona de la app: legible y ordenable en Excel sin depender de la zona del equipo. */
export function formatStamp(d: Date | null, tz = appTimezone()): string {
  if (!d) return "";
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  ) as Record<string, string>;
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

type ReasonLabels = Map<string, { label_es: string; label_en: string }>;

/** Una fila del reporte por referido. Puro (sin base ni zona fija) para poder probarlo. */
export function reportRow(r: ReferralRow, d: Dictionary, locale: Locale, reasons: ReasonLabels, tz: string) {
  const reason = r.closeReasonCode ? reasons.get(r.closeReasonCode) : undefined;
  const reasonLabel = reason ? (locale === "en" ? reason.label_en : reason.label_es) : (r.closeReasonCode ?? "");
  return [
    refCode(r.refNumber),
    formatStamp(r.createdAt, tz),
    r.clinic.name,
    r.createdBy.fullName,
    r.firstName,
    r.lastName,
    r.phone,
    formatAddress(addressFromRow(r)),
    r.eventName ?? "",
    d.status[r.status],
    r.producer?.fullName ?? "",
    r.producer ? d.producer_type[r.producer.producerType] : "",
    formatStamp(r.assignedAt, tz),
    r.status === "nuevo" ? "" : r.contactAttempts,
    r.planName ?? "",
    dateToYmd(r.enrollmentDate) ?? "",
    dateToYmd(r.effectiveDate) ?? "",
    r.status === "no_inscrito" ? reasonLabel : "",
    r.closeReasonDetail ?? "",
    formatStamp(r.closedAt, tz),
  ];
}

export function reportHeaders(t: ReportText): string[] {
  return [
    t.col_ref,
    t.col_created,
    t.col_clinic,
    t.col_registered_by,
    t.col_first_name,
    t.col_last_name,
    t.col_phone,
    t.col_address,
    t.col_event,
    t.col_status,
    t.col_producer,
    t.col_producer_type,
    t.col_assigned,
    t.col_attempts,
    t.col_plan,
    t.col_enrollment_date,
    t.col_effective_date,
    t.col_reason,
    t.col_reason_detail,
    t.col_closed,
  ];
}

export async function buildReferralsReport(
  s: AuthSession,
  q: ReportQuery,
  d: Dictionary,
  locale: Locale,
): Promise<{ buffer: Buffer; filename: string; rows: number }> {
  if (s.role !== "maestro" && s.role !== "productor") throw new ApiError(403, "forbidden");
  const range = createdAtRange(q.from, q.to);
  const dateField = s.role === "productor" ? "assignedAt" : "createdAt";
  const where = scoped(s, {
    ...(q.status ? { status: q.status } : {}),
    ...(q.clinic_id ? { clinicId: q.clinic_id } : {}),
    ...(q.producer_id ? { producerId: q.producer_id } : {}),
    ...(range.gte || range.lt ? { [dateField]: range } : {}),
  });

  const total = await prisma.referral.count({ where });
  if (total > MAX_REPORT_ROWS) throw new ApiError(422, "report_too_large");

  const [rows, reasons] = await Promise.all([
    prisma.referral.findMany({ where, include: referralInclude, orderBy: [{ createdAt: "desc" }, { id: "asc" }] }),
    loadReasons(),
  ]);

  const t = d.master.report;
  const tz = appTimezone();
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet(t.sheet);
  const headers = reportHeaders(t);
  sheet.columns = headers.map((h) => ({ header: h, width: Math.max(14, h.length + 4) }));
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };
  for (const r of rows) sheet.addRow(reportRow(r, d, locale, reasons, tz));

  // Auditoria: quien descargo datos de pacientes, con que filtros y cuantas filas.
  await prisma.auditLog.create({
    data: { actorUserId: s.userId, action: "referrals.exported", entityType: "referral", data: { ...q, role: s.role, rows: rows.length, ...(s.viewAs ? { view_as: { kind: s.viewAs.kind, id: s.viewAs.targetId } } : {}) } },
  });

  const stamp = formatStamp(new Date(), tz).slice(0, 10);
  const buf = await wb.xlsx.writeBuffer();
  return { buffer: Buffer.from(buf), filename: `${t.filename}_${stamp}.xlsx`, rows: rows.length };
}
