import { prisma } from "../db";
import { ApiError } from "../errors";
import { appUrlOrigin } from "../auth/session";
import { TOKEN_TTL_HOURS, issueUserToken, revokeUserToken } from "../auth/user-tokens";
import { emailEnabled, sendEmail, type SendResult } from "./send";
import { inviteEmail, resetEmail } from "./templates";

// Correos de cuenta: invitacion al crear un usuario y enlace para restablecer la contrasena.

function linkFor(raw: string): string | null {
  const origin = appUrlOrigin();
  return origin ? `${origin}/activar?token=${encodeURIComponent(raw)}` : null;
}

interface UserForEmail {
  id: string;
  email: string;
  fullName: string;
  role: string;
  locale: "es" | "en";
}

/**
 * Envia la invitacion con enlace para crear la contrasena. Nunca lanza: si el correo no sale (sin
 * configurar, Resend lo rechaza, sin APP_URL) devuelve sent=false y quien llama muestra la contrasena
 * temporal como hasta ahora. Si no salio, el enlace se anula.
 */
export async function sendInvite(user: UserForEmail): Promise<SendResult> {
  try {
    const raw = await issueUserToken(user.id, "invite");
    const link = linkFor(raw);
    const result: SendResult = link
      ? await sendEmail(
          inviteEmail(user.email, user.locale, { name: user.fullName, role: user.role, link, hours: TOKEN_TTL_HOURS.invite }),
        )
      : { sent: false, reason: "error", error: "APP_URL no configurado" };
    // En desarrollo sin Resend el correo se imprime en la consola: el enlace se deja vivo para poder probarlo.
    const devConsole = !result.sent && result.reason === "disabled" && process.env.NODE_ENV !== "production";
    if (!result.sent && !devConsole) await revokeUserToken(raw);
    return result;
  } catch (e) {
    console.error("[email] No se pudo enviar la invitacion", e);
    return { sent: false, reason: "error" };
  }
}

/**
 * Para la respuesta de las altas: si salio la invitacion, no se muestra la contrasena temporal
 * (la persona crea la suya con el enlace); si no salio, se muestra como siempre.
 */
export async function inviteOrTempPassword(user: UserForEmail, tempPassword: string | null, invite = true) {
  if (invite) {
    const r = await sendInvite(user);
    if (r.sent) return { invite_sent: true as const };
  }
  return tempPassword ? { temp_password: tempPassword } : {};
}

/** El maestro pide mandar un enlace para restablecer la contrasena (en vez de fijarla a mano). */
export async function sendResetLink(actorUserId: string, userId: string) {
  if (!emailEnabled()) throw new ApiError(422, "email_not_configured");
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, fullName: true, active: true, locale: true },
  });
  if (!user) throw new ApiError(404, "not_found");
  if (!user.active) throw new ApiError(422, "user_inactive");
  const raw = await issueUserToken(user.id, "reset");
  const link = linkFor(raw);
  if (!link) {
    await revokeUserToken(raw);
    throw new ApiError(422, "email_not_configured");
  }
  const result = await sendEmail(resetEmail(user.email, user.locale, { name: user.fullName, link, hours: TOKEN_TTL_HOURS.reset }));
  if (!result.sent) {
    await revokeUserToken(raw);
    throw new ApiError(502, "email_send_failed");
  }
  await prisma.auditLog.create({
    data: { actorUserId, action: "user.reset_link_sent", entityType: "user", entityId: user.id },
  });
  return { sent: true, email: user.email };
}
