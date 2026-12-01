import { after } from "next/server";
import { handleError } from "@/lib/errors";
import { json, parseId, readJson } from "@/lib/http";
import { requireSession } from "@/lib/auth/guard";
import { sendPendingReferralEmails } from "@/lib/email/referral-notices";
import { reassignSchema } from "@/lib/referrals/schemas";
import { reassignReferral } from "@/lib/referrals/service";

export const dynamic = "force-dynamic";

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const s = await requireSession(["maestro"]);
    const id = parseId(params.id);
    const body = reassignSchema.parse(await readJson(req));
    const result = await reassignReferral(s, id, body);
    // Correo al productor (sin datos del paciente), despues de responder para no demorar la asignacion.
    after(() => sendPendingReferralEmails({ referralId: id }).catch((e) => console.error("[email] aviso de referido", e)));
    return json(result);
  } catch (e) {
    return handleError(e);
  }
}
