import { requirePageSession } from "@/lib/auth/guard";
import { i18nFor } from "@/i18n/server";
import { appTimezone } from "@/lib/dates";
import { listAllUsers } from "@/lib/directory";
import { UsersView, type UserRow } from "./users-view";

export const dynamic = "force-dynamic";

// Directorio de todas las cuentas con acceso y su rol. Solo lectura: cada fila enlaza a la pantalla
// donde se administra (clinica, productores o maestros).
export default async function MaestroUsuarios() {
  const s = await requirePageSession(["maestro"]);
  const { locale, d } = await i18nFor(s.locale);
  const res = await listAllUsers();
  const u = d.master.users;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">{u.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{u.subtitle}</p>
      </div>
      <UsersView
        initial={res.items as UserRow[]}
        t={u}
        locale={locale}
        timezone={appTimezone()}
        canManageMasters={s.superAdmin}
      />
    </div>
  );
}
