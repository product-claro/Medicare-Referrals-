import { after } from "next/server";
import { handleError } from "@/lib/errors";
import { json, parseId, readJson } from "@/lib/http";
import { requireSession } from "@/lib/auth/guard";
import { sendPendingReferralEmails } from "@/lib/email/referral-notices";
import { assignSchema } from "@/lib/referrals/schemas";
import { assignReferral } from "@/lib/referrals/service";

export const dynamic = "force-dynamic";

// Asignacion manual a un productor individual activo. Si ya no esta 'nuevo' -> 409 already_assigned.
export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const s = await requireSession(["maestro"]);
    const id = parseId(params.id);
    const body = assignSchema.parse(await readJson(req));
    const result = await assignReferral(s, id, body.producer_id);
    // Correo al productor (sin datos del paciente), despues de responder para no demorar la asignacion.
    after(() => sendPendingReferralEmails({ referralId: id }).catch((e) => console.error("[email] aviso de referido", e)));
    return json(result);
  } catch (e) {
    return handleError(e);
  }
}
