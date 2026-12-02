// "Ver como": el administrador maestro (superAdmin) navega la app como una clinica o un productor.
// La cookie solo guarda a quien se mira y la sesion a la que pertenece; getSession() la respeta
// unicamente si la sesion real es de un maestro superAdmin y el sid coincide (ver guard.ts).
// Mientras esta activa, la vista es de solo lectura: el proxy rechaza toda escritura en /api salvo
// salir de "ver como", cerrar sesion o cambiar idioma. Sin dependencias de Node: corre en el proxy.

export const VIEW_AS_COOKIE = "rf_view_as";
export const VIEW_AS_TTL_SECONDS = 12 * 3600;

export type ViewAsKind = "clinica" | "productor";

export interface ViewAsCookie {
  sid: string; // sessions.id de quien mira
  kind: ViewAsKind;
  id: string; // clinics.id o producers.id
}

/** Rutas que se pueden escribir mientras "ver como" esta activo. */
export const VIEW_AS_WRITABLE_API = new Set(["/api/view-as", "/api/auth/logout", "/api/me/locale"]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function encodeViewAs(v: ViewAsCookie): string {
  return `${v.kind}.${v.id}.${v.sid}`;
}

export function parseViewAs(raw: string | undefined | null): ViewAsCookie | null {
  if (!raw) return null;
  const [kind, id, sid, ...rest] = raw.split(".");
  if (rest.length > 0 || (kind !== "clinica" && kind !== "productor")) return null;
  if (!id || !sid || !UUID.test(id) || !UUID.test(sid)) return null;
  return { kind, id, sid };
}
