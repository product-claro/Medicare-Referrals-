import { handleError } from "@/lib/errors";
import { requireSession } from "@/lib/auth/guard";
import { buildReferralTemplate } from "@/lib/referrals/import";

export const dynamic = "force-dynamic";

// Plantilla .xlsx para registrar los prospectos de un evento de la clinica.
export async function GET() {
  try {
    await requireSession(["clinica"]);
    const buf = await buildReferralTemplate();
    // Ver nota en producers-import.ts: exceljs contamina el tipo global Buffer.
    return new Response(buf as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="plantilla_evento.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return handleError(e);
  }
}
