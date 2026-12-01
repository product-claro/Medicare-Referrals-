import ExcelJS from "exceljs";
import { ApiError } from "./errors";
import { createClinic } from "./directory";
import { createClinicSchema } from "./referrals/schemas";

// Carga masiva de clinicas por Excel (mismo patron que producers-import.ts). Orden de columnas fijo,
// no se lee por encabezado: A nombre de la clinica, B nombre del administrador, C correo de acceso.
// Cada clinica se crea con su usuario administrador y una contrasena temporal que se muestra una vez.
const MAX_ROWS = 500;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;

const HEADERS = ["Nombre de la clínica", "Nombre del administrador", "Correo de acceso"];
const EXAMPLE_ROW = ["Clínica Ejemplo Norte", "María López", "maria.lopez@clinica-ejemplo.com"];

export async function buildClinicTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Clínicas");
  sheet.columns = HEADERS.map((h) => ({ header: h, width: Math.max(24, h.length + 4) }));
  sheet.getRow(1).font = { bold: true };
  sheet.addRow(EXAMPLE_ROW);
  sheet.getRow(2).font = { italic: true, color: { argb: "FF64748B" } };

  const info = wb.addWorksheet("Instrucciones");
  info.columns = [{ width: 100 }];
  info.addRows([
    ["Una fila por clínica. Las tres columnas son obligatorias."],
    ["La persona de la columna B queda como administradora de la clínica: ve todos sus referidos y entra con el correo de la columna C."],
    ["A cada administrador se le genera una contraseña temporal, que se muestra una sola vez al terminar la carga. Deberá cambiarla al entrar."],
    ["No incluyas datos de pacientes ni números de Medicare o Medicaid."],
    ["Borra la fila de ejemplo (fila 2) antes de subir tu propio archivo, o déjala y se procesará como una clínica más."],
    [`Máximo ${MAX_ROWS} filas por archivo.`],
  ]);

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

interface ParsedRow {
  excelRow: number;
  raw: Record<string, unknown>;
}

function cellText(row: ExcelJS.Row, col: number): string | undefined {
  const v = row.getCell(col).value;
  if (v === null || v === undefined) return undefined;
  const s = typeof v === "object" && "text" in (v as object) ? String((v as { text: unknown }).text) : String(v);
  const trimmed = s.trim();
  return trimmed === "" ? undefined : trimmed;
}

export async function parseClinicWorkbook(buf: Buffer): Promise<ParsedRow[]> {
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
    const name = cellText(row, 1);
    const full_name = cellText(row, 2);
    const email = cellText(row, 3)?.toLowerCase();
    if (!name && !full_name && !email) return; // fila vacia, se ignora
    rows.push({ excelRow: rowNumber, raw: { name, full_name, email } });
  });

  if (rows.length === 0) throw new ApiError(400, "no_rows");
  if (rows.length > MAX_ROWS) throw new ApiError(400, "too_many_rows");
  return rows;
}

export interface ClinicImportResult {
  row: number;
  status: "created" | "error";
  name?: string;
  email?: string;
  temp_password?: string;
  error_code?: string;
  error_fields?: Record<string, string>;
}

export async function bulkCreateClinics(actorUserId: string, buf: Buffer): Promise<ClinicImportResult[]> {
  const rows = await parseClinicWorkbook(buf);
  const results: ClinicImportResult[] = [];

  // Secuencial: un nombre o correo repetido dentro del mismo archivo lo detecta la restriccion
  // unica de la base en la segunda ocurrencia y se reporta en esa fila.
  for (const { excelRow, raw } of rows) {
    const parsed = createClinicSchema.safeParse(raw);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) fields[issue.path.join(".") || "_"] = issue.message;
      results.push({ row: excelRow, status: "error", error_code: "validation_error", error_fields: fields });
      continue;
    }
    try {
      const created = await createClinic(actorUserId, parsed.data, { invite: false });
      results.push({
        row: excelRow,
        status: "created",
        name: created.name,
        email: created.user?.email,
        temp_password: created.user?.temp_password ?? undefined,
      });
    } catch (e) {
      if (e instanceof ApiError) {
        results.push({ row: excelRow, status: "error", error_code: e.code });
        continue;
      }
      const message = e instanceof Error ? e.message : String(e);
      if (message.includes("Unique constraint") || message.includes("ux_clinics_name")) {
        results.push({ row: excelRow, status: "error", error_code: "duplicate" });
      } else if (message.includes("contains_mbi")) {
        results.push({ row: excelRow, status: "error", error_code: "mbi_not_allowed" });
      } else {
        results.push({ row: excelRow, status: "error", error_code: "internal_error" });
      }
    }
  }
  return results;
}
