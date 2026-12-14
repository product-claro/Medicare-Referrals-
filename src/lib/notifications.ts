import { prisma } from "./db";
import { ApiError } from "./errors";
import type { AuthSession } from "./auth/guard";

// Avisos al productor. Los crea el trigger de la base al asignar/reasignar (kind + params, sin MBI).
// La API devuelve kind + params; el texto se arma en la interfaz con el diccionario del idioma del usuario.

function view(n: {
  id: string;
  kind: string;
  params: unknown;
  referralId: string | null;
  createdAt: Date;
  readAt: Date | null;
}) {
  return {
    id: n.id,
    kind: n.kind,
    params: n.params as Record<string, string | number>,
    referral_id: n.referralId,
    created_at: n.createdAt.toISOString(),
    read_at: n.readAt ? n.readAt.toISOString() : null,
  };
}

// Con "Ver como" un productor se leen SUS avisos (solo lectura: marcar como leido esta bloqueado).
function readerId(s: AuthSession): string | null {
  return s.viewAs ? s.viewAs.targetUserId : s.userId;
}

export async function listNotifications(s: AuthSession, limit = 100) {
  const reader = readerId(s);
  if (!reader) return { items: [], unread: 0 };
  const rows = await prisma.notification.findMany({
    where: { recipientUserId: reader },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  // No leidos primero, luego por fecha (el orden por fecha ya viene de la consulta; el sort es estable).
  const items = rows.map(view).sort((a, b) => Number(a.read_at !== null) - Number(b.read_at !== null));
  return { items, unread: items.filter((i) => !i.read_at).length };
}

export async function unreadCount(s: AuthSession): Promise<number> {
  const reader = readerId(s);
  if (!reader) return 0;
  return prisma.notification.count({ where: { recipientUserId: reader, readAt: null } });
}

export async function markRead(s: AuthSession, id: string) {
  const res = await prisma.notification.updateMany({
    where: { id, recipientUserId: s.userId, readAt: null },
    data: { readAt: new Date() },
  });
  if (res.count === 0) {
    const exists = await prisma.notification.findFirst({ where: { id, recipientUserId: s.userId }, select: { id: true } });
    if (!exists) throw new ApiError(404, "not_found");
  }
  return { id, read: true };
}

export async function markAllRead(s: AuthSession) {
  await prisma.notification.updateMany({
    where: { recipientUserId: s.userId, readAt: null },
    data: { readAt: new Date() },
  });
}

// Bandeja de entrada del productor: cada aviso con el estado ACTUAL de su referido, si sigue siendo suyo.
// Un referido que ya se reasigno a otro no se consulta (no es de su alcance): solo queda el aviso.
export async function listInbox(s: AuthSession, limit = 200) {
  const { items } = await listNotifications(s, limit);
  const ids = [...new Set(items.map((i) => i.referral_id).filter((x): x is string => Boolean(x)))];
  const mine =
    ids.length && s.producerId
      ? await prisma.referral.findMany({
          where: { id: { in: ids }, producerId: s.producerId },
          select: { id: true, status: true, contactAttempts: true },
        })
      : [];
  const byId = new Map(mine.map((r) => [r.id, r]));
  return items.map((i) => {
    const r = i.referral_id ? byId.get(i.referral_id) : undefined;
    return { ...i, referral: r ? { status: r.status, attempts: r.contactAttempts } : null };
  });
}

export async function markAllReadApi(s: AuthSession) {
  await markAllRead(s);
  return { ok: true };
}
