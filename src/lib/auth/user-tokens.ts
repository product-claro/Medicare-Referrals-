import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../db";
import { ApiError } from "../errors";
import { hashPassword } from "./password";

// Enlaces de un solo uso para crear o restablecer la contrasena. El token (32 bytes aleatorios) solo
// viaja en el correo; en la base queda su hash SHA-256. Emitir uno nuevo anula los anteriores del mismo
// tipo, y usarlo anula todos los del usuario.

export type TokenPurpose = "invite" | "reset";

export const TOKEN_TTL_HOURS: Record<TokenPurpose, number> = { invite: 72, reset: 2 };

const hashToken = (raw: string) => createHash("sha256").update(raw).digest("hex");

export async function issueUserToken(userId: string, purpose: TokenPurpose): Promise<string> {
  const raw = randomBytes(32).toString("base64url");
  const now = new Date();
  await prisma.$transaction([
    prisma.userToken.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: now } }),
    prisma.userToken.create({
      data: {
        userId,
        purpose,
        tokenHash: hashToken(raw),
        expiresAt: new Date(now.getTime() + TOKEN_TTL_HOURS[purpose] * 3_600_000),
      },
    }),
  ]);
  return raw;
}

/** Anula un token recien emitido (p. ej. si el correo no salio): asi no queda un enlace vivo sin dueno. */
export async function revokeUserToken(raw: string): Promise<void> {
  await prisma.userToken.updateMany({ where: { tokenHash: hashToken(raw), usedAt: null }, data: { usedAt: new Date() } });
}

async function findValid(raw: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(raw)) return null;
  const t = await prisma.userToken.findUnique({
    where: { tokenHash: hashToken(raw) },
    include: { user: { select: { id: true, email: true, fullName: true, active: true, role: true } } },
  });
  if (!t || t.usedAt || t.expiresAt <= new Date() || !t.user.active) return null;
  return t;
}

/** Para la pagina de activacion: dice si el enlace sirve (sin consumirlo). */
export async function peekUserToken(raw: string) {
  const t = await findValid(raw);
  return t ? { purpose: t.purpose as TokenPurpose, email: t.user.email, full_name: t.user.fullName } : null;
}

/** Fija la contrasena con un enlace valido y lo consume. Cierra las sesiones abiertas del usuario. */
export async function setPasswordWithToken(raw: string, newPassword: string, ip: string | null) {
  const t = await findValid(raw);
  if (!t) throw new ApiError(400, "token_invalid");
  const passwordHash = await hashPassword(newPassword);
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    // Consumo atomico: si dos pestanas envian a la vez, solo una gana.
    const claimed = await tx.userToken.updateMany({ where: { id: t.id, usedAt: null }, data: { usedAt: now } });
    if (claimed.count === 0) throw new ApiError(400, "token_invalid");
    await tx.userToken.updateMany({ where: { userId: t.userId, usedAt: null }, data: { usedAt: now } });
    await tx.user.update({
      where: { id: t.userId },
      data: { passwordHash, mustChangePassword: false, failedLoginCount: 0, lockedUntil: null },
    });
    await tx.session.updateMany({ where: { userId: t.userId, revokedAt: null }, data: { revokedAt: now } });
    await tx.auditLog.create({
      data: {
        actorUserId: t.userId,
        action: t.purpose === "invite" ? "password.set_from_invite" : "password.set_from_reset_link",
        entityType: "user",
        entityId: t.userId,
        ip,
      },
    });
  });
  return { email: t.user.email };
}
