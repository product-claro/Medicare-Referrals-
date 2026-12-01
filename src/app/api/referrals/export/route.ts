import { handleError } from "@/lib/errors";
import { queryObject } from "@/lib/http";
import { requireSession } from "@/lib/auth/guard";
import { getDictionary, getLocale } from "@/i18n/server";
import { buildReferralsReport, reportQuerySchema } from "@/lib/referrals/report";

export const dynamic = "force-dynamic";

// Reporte .xlsx de referidos con los mismos filtros de la lista: status, clinic_id, producer_id, from, to
// (YYYY-MM-DD). Maestro: todos; productor: solo los suyos. Queda registrado en audit_log.
export async function GET(req: Request) {
  try {
    const s = await requireSession(["maestro", "productor"]);
    const q = reportQuerySchema.parse(queryObject(req));
    const locale = await getLocale(s.locale);
    const { buffer, filename } = await buildReferralsReport(s, q, getDictionary(locale), locale);
    // Ver nota en producers-import.ts: exceljs contamina el tipo global Buffer.
    return new Response(buffer as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return handleError(e);
  }
}
