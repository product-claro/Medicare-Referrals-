import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { buildClinicTemplate, parseClinicWorkbook } from "./clinics-import";

async function workbook(rows: (string | null)[][]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Clínicas");
  sheet.addRow(["Nombre de la clínica", "Nombre del administrador", "Correo de acceso"]);
  for (const r of rows) sheet.addRow(r);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe("parseClinicWorkbook", () => {
  it("lee las columnas por posicion, normaliza el correo e ignora filas vacias", async () => {
    const buf = await workbook([
      ["Clínica Uno", "Ana Pérez", "ANA@Clinica.com"],
      [null, null, null],
      ["Clínica Dos", "Luis Gómez", "luis@clinica.com"],
    ]);
    const rows = await parseClinicWorkbook(buf);
    expect(rows).toEqual([
      { excelRow: 2, raw: { name: "Clínica Uno", full_name: "Ana Pérez", email: "ana@clinica.com" } },
      { excelRow: 4, raw: { name: "Clínica Dos", full_name: "Luis Gómez", email: "luis@clinica.com" } },
    ]);
  });

  it("rechaza un archivo sin filas", async () => {
    await expect(parseClinicWorkbook(await workbook([]))).rejects.toMatchObject({ code: "no_rows" });
  });

  it("rechaza algo que no es un Excel", async () => {
    await expect(parseClinicWorkbook(Buffer.from("no es excel"))).rejects.toMatchObject({ code: "invalid_file" });
  });

  it("la plantilla trae la fila de ejemplo, que se lee como una clinica", async () => {
    const rows = await parseClinicWorkbook(await buildClinicTemplate());
    expect(rows).toHaveLength(1);
    expect(rows[0]?.raw.name).toBe("Clínica Ejemplo Norte");
  });
});
