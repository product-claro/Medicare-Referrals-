import { NextResponse, type NextRequest } from "next/server";
import {
  ROLE_HOME,
  SESSION_COOKIE,
  appUrlOrigin,
  sessionCookieOptions,
  sessionTtlSeconds,
  signSession,
  verifySessionToken,
  type Role,
} from "@/lib/auth/session";
import { devRoleSwitcherEnabled } from "@/lib/dev/role-switcher";
import { VIEW_AS_COOKIE, VIEW_AS_WRITABLE_API, parseViewAs } from "@/lib/auth/view-as";

// Primera barrera: sin tocar la base. La autorizacion real es requireSession() en cada handler / pagina.

const PAGE_PREFIX_ROLE: Array<[string, Role]> = [
  ["/clinica", "clinica"],
  ["/maestro", "maestro"],
  ["/productor", "productor"],
];

const PUBLIC_PAGES = new Set(["/login", "/activar"]);
const PUBLIC_API = new Set(["/api/auth/login", "/api/auth/activate", "/api/health", "/api/me/locale"]);
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const MULTIPART_API = new Set(["/api/producers/bulk", "/api/clinics/bulk", "/api/referrals/bulk"]);

function json(status: number, code: string) {
  return NextResponse.json({ error: { code } }, { status });
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const isCron = pathname.startsWith("/api/cron/"); // se autentica con Bearer CRON_SECRET en el handler

  // CSRF: Origin debe coincidir con APP_URL y el cuerpo, si lo hay, debe ser JSON.
  if (isApi && MUTATING.has(req.method) && !isCron) {
    const allowed = appUrlOrigin();
    const origin = req.headers.get("origin");
    if (!allowed || origin !== allowed) return json(403, "origin_not_allowed");
    const ct = req.headers.get("content-type");
    // Excepcion: las cargas masivas suben un .xlsx como multipart/form-data.
    const multipartOk = MULTIPART_API.has(pathname) && ct?.toLowerCase().startsWith("multipart/form-data");
    if (ct && !multipartOk && !ct.toLowerCase().startsWith("application/json")) {
      return json(415, "unsupported_media_type");
    }
  }

  // Selector de rol de desarrollo: sus rutas responden 404 solas si esta desactivado (ver lib/dev).
  const isDevSwitcher = pathname.startsWith("/api/dev/") && devRoleSwitcherEnabled();

  if (isCron || isDevSwitcher || PUBLIC_API.has(pathname) || PUBLIC_PAGES.has(pathname)) return NextResponse.next();

  const payload = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!payload) {
    if (isApi) return json(401, "unauthorized");
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    const res = NextResponse.redirect(url);
    if (req.cookies.has(SESSION_COOKIE)) res.cookies.delete(SESSION_COOKIE);
    return res;
  }

  // "Ver como" (solo maestro): la vista es de solo lectura. Basta con que la cookie exista para
  // bloquear: una cookie falsa solo puede quitar permisos; darlos lo decide getSession() con la base.
  const viewAs = payload.role === "maestro" ? parseViewAs(req.cookies.get(VIEW_AS_COOKIE)?.value) : null;
  const viewing = viewAs && viewAs.sid === payload.sid ? viewAs : null;
  if (viewing && isApi && MUTATING.has(req.method) && !VIEW_AS_WRITABLE_API.has(pathname)) {
    return json(403, "view_as_read_only");
  }

  // Control grueso por prefijo: rol equivocado -> inicio de su rol. Con "ver como" el rol que se
  // mira tambien pasa; la pagina vuelve a validar con requirePageSession().
  if (!isApi) {
    const match = PAGE_PREFIX_ROLE.find(([p]) => pathname === p || pathname.startsWith(p + "/"));
    if (match && match[1] !== payload.role && match[1] !== viewing?.kind) {
      const url = req.nextUrl.clone();
      url.pathname = ROLE_HOME[payload.role];
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  const res = NextResponse.next();

  // Ventana deslizante de la cookie: se renueva cuando queda menos de la mitad.
  const ttl = sessionTtlSeconds(payload.role);
  if (payload.exp - Date.now() / 1000 < ttl / 2) {
    const fresh = await signSession({ ...payload, exp: Math.floor(Date.now() / 1000) + ttl });
    res.cookies.set(SESSION_COOKIE, fresh, sessionCookieOptions(ttl));
  }
  return res;
}

export const config = {
  // Los .svg de /public (logo) son estaticos y publicos: el login los necesita sin sesion.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.svg$).*)"],
};
