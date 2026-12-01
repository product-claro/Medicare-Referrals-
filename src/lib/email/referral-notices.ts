import { prisma } from "../db";
import { appUrlOrigin } from "../auth/session";
import { refCode } from "../referrals/serialize";
import { emailEnabled, sendEmail } from "./send";
import { referralNoticeEmail } from "./templates";

// Correo generico al productor cuando le asignan (o le quitan) un referido. El aviso en la app lo crea el
// trigger de la base (tabla notifications); aca solo se manda el correo de los avisos pendientes.
// Sin datos del paciente: solo el codigo del referido y el enlace a la app.
//
// Se llama justo despues de asignar/reasignar (con after(), sin demorar la respuesta) y desde
// /api/cron/notifications como reintento. Cada aviso se "reclama" marcando email_sent_at antes de enviar,
// para que dos procesos a la vez no manden el mismo correo dos veces.

const MAX_AGE_HOURS = 24; // un aviso de hace mas de un dia ya no vale la pena mandarlo
const MAX_ATTEMPT_ERROR = 300;

export async function sendPendingReferralEmails(opts: { referralId?: string; limit?: number } = {}) {
  if (!emailEnabled()) return { enabled: false, sent: 0, failed: 0 };
  const origin = appUrlOrigin();
  if (!origin) return { enabled: false, sent: 0, failed: 0 };

  const since = new Date(Date.now() - MAX_AGE_HOURS * 3_600_000);
  const pending = await prisma.notification.findMany({
    where: {
      emailSentAt: null,
      createdAt: { gte: since },
      ...(opts.referralId ? { referralId: opts.referralId } : {}),
      recipient: { active: true },
    },
    include: { recipient: { select: { email: true, locale: true } } },
    orderBy: { createdAt: "asc" },
    take: opts.limit ?? 50,
  });

  let sent = 0;
  let failed = 0;
  for (const n of pending) {
    if (n.kind !== "referral_assigned" && n.kind !== "referral_unassigned") continue;
    const claimed = await prisma.notification.updateMany({
      where: { id: n.id, emailSentAt: null },
      data: { emailSentAt: new Date(), emailError: null },
    });
    if (claimed.count === 0) continue; // otro proceso lo tomo

    const params = n.params as { ref_number?: number };
    const code = params.ref_number !== undefined ? refCode(params.ref_number) : "";
    const link = n.kind === "referral_assigned" && n.referralId ? `${origin}/productor/referidos/${n.referralId}` : `${origin}/productor`;
    const result = await sendEmail(referralNoticeEmail(n.recipient.email, n.recipient.locale, { kind: n.kind, refCode: code, link }));
    if (result.sent) {
      sent++;
    } else {
      failed++;
      // Se libera para que el cron lo reintente, dejando el ultimo error a la vista.
      await prisma.notification.update({
        where: { id: n.id },
        data: { emailSentAt: null, emailError: (result.reason === "error" ? result.error ?? "error" : "disabled").slice(0, MAX_ATTEMPT_ERROR) },
      });
    }
  }
  return { enabled: true, sent, failed };
}
