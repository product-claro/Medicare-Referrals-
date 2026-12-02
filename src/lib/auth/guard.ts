import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/errors";
import { ROLE_HOME, SESSION_COOKIE, sessionTtlSeconds, verifySessionToken, type Role } from "./session";
import { VIEW_AS_COOKIE, parseViewAs, type ViewAsKind } from "./view-as";

/** Presente cuando el administrador maestro esta usando "Ver como". */
export interface ViewAs {
  kind: ViewAsKind;
  /** clinics.id o producers.id que se esta mirando. */
  targetId: string;
  targetName: string;
  /** Usuario del productor (para ver sus avisos); null para clinicas o productores sin acceso. */
  targetUserId: string | null;
  /** Nombre real de quien mira (el maestro). userId de la sesion sigue siendo el suyo. */
  realName: string;
}

export interface AuthSession {
  sessionId: string;
  userId: string;
  role: Role;
  clinicId: string | null;
  // Solo relevante con role = clinica: true ve todos los referidos de la clinica, false solo los propios.
  clinicAdmin: boolean;
  // Solo relevante con role = maestro: true puede crear y administrar otras cuentas de maestro.
  superAdmin: boolean;
  producerId: string | null;
  fullName: string;
  email: string;
  locale: "es" | "en";
  mustChangePassword: boolean;
  /** "Ver como" activo: role/clinicId/producerId son los de lo que se mira; userId sigue siendo el maestro. */
  viewAs?: ViewAs;
}

const TOUCH_INTERVAL_MS = 60_000;

// Autorizacion real: valida la cookie Y la fila en sessions/users. Devuelve null si algo falla.
export async function getSession(): Promise<AuthSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const row = await prisma.session.findUnique({
    where: { id: payload.sid },
    include: { user: { include: { clinic: { select: { active: true } } } } },
  });
  const now = new Date();
  if (!row || row.userId !== payload.uid || row.revokedAt || row.expiresAt <= now) return null;
  const u = row.user;
  if (!u.active) return null;
  if (u.role === "clinica" && !u.clinic?.active) return null;
  // El rol de la cookie debe coincidir con el actual en la base.
  if (u.role !== payload.role) return null;

  if (now.getTime() - row.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    // Ventana deslizante, como maximo una vez por minuto; best effort.
    await prisma.session
      .update({
        where: { id: row.id },
        data: { lastSeenAt: now, expiresAt: new Date(now.getTime() + sessionTtlSeconds(u.role) * 1000) },
      })
      .catch(() => undefined);
  }

  const real: AuthSession = {
    sessionId: row.id,
    userId: u.id,
    role: u.role,
    clinicId: u.clinicId,
    clinicAdmin: u.clinicAdmin,
    superAdmin: u.superAdmin,
    producerId: u.producerId,
    fullName: u.fullName,
    email: u.email,
    locale: u.locale,
    mustChangePassword: u.mustChangePassword,
  };
  if (u.role === "maestro" && u.superAdmin && !u.mustChangePassword) {
    const view = parseViewAs((await cookies()).get(VIEW_AS_COOKIE)?.value);
    if (view && view.sid === row.id) return (await applyViewAs(real, view.kind, view.id)) ?? real;
  }
  return real;
}

// Sesion efectiva de "Ver como": mismo alcance que un administrador de la clinica o que el productor.
// Si lo que se mira ya no existe o esta inactivo, se ignora y queda la sesion real del maestro.
export async function applyViewAs(real: AuthSession, kind: ViewAsKind, id: string): Promise<AuthSession | null> {
  const base = { ...real, clinicId: null, producerId: null, clinicAdmin: false, superAdmin: false };
  if (kind === "clinica") {
    const c = await prisma.clinic.findUnique({ where: { id }, select: { id: true, name: true, active: true } });
    if (!c?.active) return null;
    return {
      ...base,
      role: "clinica",
      clinicId: c.id,
      clinicAdmin: true,
      fullName: c.name,
      viewAs: { kind, targetId: c.id, targetName: c.name, targetUserId: null, realName: real.fullName },
    };
  }
  const p = await prisma.producer.findUnique({
    where: { id },
    select: { id: true, fullName: true, active: true, user: { select: { id: true } } },
  });
  if (!p?.active) return null;
  return {
    ...base,
    role: "productor",
    producerId: p.id,
    fullName: p.fullName,
    viewAs: { kind, targetId: p.id, targetName: p.fullName, targetUserId: p.user?.id ?? null, realName: real.fullName },
  };
}

interface GuardOptions {
  /** Permite entrar aunque must_change_password sea true (cambio de clave, logout, me). */
  allowMustChange?: boolean;
}

// Para route handlers: lanza ApiError (401 / 403) que handleError convierte en respuesta.
export async function requireSession(roles?: Role[], opts: GuardOptions = {}): Promise<AuthSession> {
  const s = await getSession();
  if (!s) throw new ApiError(401, "unauthorized");
  if (s.mustChangePassword && !opts.allowMustChange) throw new ApiError(403, "password_change_required");
  if (roles && !roles.includes(s.role)) throw new ApiError(403, "forbidden");
  return s;
}

// Para server components / layouts: redirige en vez de lanzar.
export async function requirePageSession(roles?: Role[], opts: GuardOptions = {}): Promise<AuthSession> {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.mustChangePassword && !opts.allowMustChange) redirect("/cambiar-clave");
  if (roles && !roles.includes(s.role)) redirect(ROLE_HOME[s.role]);
  return s;
}
