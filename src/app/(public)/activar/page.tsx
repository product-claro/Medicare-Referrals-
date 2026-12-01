import { getDictionary, getLocale } from "@/i18n/server";
import { peekUserToken } from "@/lib/auth/user-tokens";
import { ActivateForm } from "./activate-form";

export const dynamic = "force-dynamic";

// Pagina publica del enlace que llega por correo (invitacion o restablecimiento): la persona elige su
// contrasena. El token viaja en la URL (no es dato del paciente) y solo se consume al guardar.
export default async function ActivarPage(props: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await props.searchParams;
  const locale = await getLocale(null);
  const d = getDictionary(locale);
  const a = d.auth;
  const info = token ? await peekUserToken(token) : null;

  return (
    <ActivateForm
      token={token}
      valid={info !== null}
      email={info?.email ?? null}
      labels={{
        title: info?.purpose === "reset" ? a.reset_title : a.activate_title,
        hint: a.activate_hint,
        email: a.email,
        next: a.new_password,
        confirm: a.confirm_password,
        submit: a.activate_submit,
        mismatch: a.passwords_do_not_match,
        invalid_title: a.activate_invalid_title,
        invalid_hint: a.activate_invalid_hint,
        done_title: a.activate_done_title,
        done_hint: a.activate_done_hint,
        go_login: a.go_login,
        errors: d.errors as Record<string, string>,
      }}
    />
  );
}
