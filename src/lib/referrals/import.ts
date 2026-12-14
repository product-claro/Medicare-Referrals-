import ExcelJS from "exceljs";
import { ApiError } from "../errors";
import type { AuthSession } from "../auth/guard";
import { DEFAULT_STATE } from "../address";
import { createReferralSchema, freeText } from "./schemas";
import { createReferral } from "./service";

// Carga masiva de prospectos de un evento de la clinica (acordado con Dave Soza el 11 dic 2026): las
// clinicas recogen asistentes en hojas de registro y los suben juntos. Mismo patron que clinics-import.ts:
// orden de columnas fijo, fila por fila, una fila invalida no aborta el archivo. Cada fila pasa por la
// misma validacion y el mismo servicio que el formulario individual (sin MBI, telefono y direccion validos).

const MAX_ROWS = 500;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;

const HEADERS = ["Nombre", "Apellido", "Teléfono", "Dirección", "Apto / Suite (opcional)", "Ciudad", "Estado (opcional, FL por defecto)", "Código postal"];
const EXAMPLE_ROW = ["Ana", "Pérez", "305 555 0100", "123 Main St", "Apt 4", "Miami", "FL", "33101"];

export const eventNameSchema = freeText(2, 120);

export async function buildReferralTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Prospectos");
  sheet.columns = HEADERS.map((h) => ({ header: h, width: Math.max(16, h.length + 4) }));
  sheet.getRow(1).font = { bold: true };
  // Texto en teléfono y código postal: Excel no les quita ceros ni los vuelve números.
  sheet.getColumn(3).numFmt = "@";
  sheet.getColumn(8).numFmt = "@";
  sheet.addRow(EXAMPLE_ROW);
  sheet.getRow(2).font = { italic: true, color: { argb: "FF64748B" } };

  const info = wb.addWorksheet("Instrucciones");
  info.columns = [{ width: 100 }];
  info.addRows([
    ["Una fila por persona que asistió al evento. Nombre, apellido, teléfono, dirección, ciudad y código postal son obligatorios."],
    ["El nombre del evento se escribe una sola vez al subir el archivo, no en la hoja."],
    ["Nunca escribas el número de Medicare ni de Medicaid: la fila se rechaza."],
    ["Borra la fila de ejemplo (fila 2) antes de subir tu archivo, o se registrará como un prospecto más."],
    [`Máximo ${MAX_ROWS} filas por archivo.`],
  ]);
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

function cellText(row: ExcelJS.Row, col: number): string | undefined {
  const v = row.getCell(col).value;
  if (v === null || v === undefined) return undefined;
  const s = typeof v === "object" && "text" in (v as object) ? String((v as { text: unknown }).text) : String(v);
  const trimmed = s.trim();
  return trimmed === "" ? undefined : trimmed;
}

interface ParsedRow {
  excelRow: number;
  raw: Record<string, unknown>;
}

export async function parseReferralWorkbook(buf: Buffer): Promise<ParsedRow[]> {
  const wb = new ExcelJS.Workbook();
  try {
    // Ver nota en producers-import.ts sobre el tipo Buffer de exceljs.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await wb.xlsx.load(buf as any);
  } catch {
    throw new ApiError(400, "invalid_file");
  }
  const sheet = wb.worksheets[0];
  if (!sheet) throw new ApiError(400, "invalid_file");

  const rows: ParsedRow[] = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return; // encabezado
    const values = [1, 2, 3, 4, 5, 6, 7, 8].map((c) => cellText(row, c));
    if (values.every((v) => v === undefined)) return; // fila vacia
    const [first_name, last_name, phone, address_line1, address_line2, city, state, zip] = values;
    // Un codigo postal escrito como numero pierde los ceros a la izquierda: se completa a 5 digitos.
    const zip_code = zip && /^[0-9]{1,4}$/.test(zip) ? zip.padStart(5, "0") : zip;
    rows.push({
      excelRow: rowNumber,
      raw: {
        first_name,
        last_name,
        phone,
        address_line1,
        ...(address_line2 ? { address_line2 } : {}),
        city,
        state: (state ?? DEFAULT_STATE).toUpperCase(),
        zip_code,
      },
    });
  });

  if (rows.length === 0) throw new ApiError(400, "no_rows");
  if (rows.length > MAX_ROWS) throw new ApiError(400, "too_many_rows");
  return rows;
}

export interface ReferralImportResult {
  row: number;
  status: "created" | "error";
  ref_code?: string;
  name?: string;
  error_code?: string;
  error_fields?: Record<string, string>;
}

export async function bulkCreateReferrals(s: AuthSession, eventName: string, buf: Buffer): Promise<ReferralImportResult[]> {
  const rows = await parseReferralWorkbook(buf);
  const results: ReferralImportResult[] = [];
  for (const { excelRow, raw } of rows) {
    const parsed = createReferralSchema.safeParse({ ...raw, event_name: eventName });
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) fields[issue.path.join(".") || "_"] = issue.message;
      const mbi = Object.values(fields).includes("mbi_not_allowed");
      results.push({ row: excelRow, status: "error", error_code: mbi ? "mbi_not_allowed" : "validation_error", error_fields: fields });
      continue;
    }
    try {
      const created = await createReferral(s, parsed.data, { source: "bulk" });
      results.push({ row: excelRow, status: "created", ref_code: created.ref_code, name: `${parsed.data.first_name} ${parsed.data.last_name}` });
    } catch (e) {
      if (e instanceof ApiError) {
        results.push({ row: excelRow, status: "error", error_code: e.code });
        continue;
      }
      const message = e instanceof Error ? e.message : String(e);
      results.push({ row: excelRow, status: "error", error_code: message.includes("contains_mbi") ? "mbi_not_allowed" : "internal_error" });
    }
  }
  return results;
}
