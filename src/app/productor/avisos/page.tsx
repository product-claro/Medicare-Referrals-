import { requirePageSession } from "@/lib/auth/guard";
import { listInbox } from "@/lib/notifications";
import { i18nFor } from "@/i18n/server";
import { formatDateTime } from "@/i18n/format";
import { Inbox, type InboxItem } from "./notification-list";

export const dynamic = "force-dynamic";

// Bandeja de entrada del productor: un aviso por asignacion o reasignacion (sin numero de Medicare), con el
// estado actual del referido. Un aviso se marca leido al abrirlo o con "Marcar todo como leido", no al
// entrar a la pagina: asi "Sin leer" significa de verdad "todavia no lo abri".
export default async function AvisosPage() {
  const s = await requirePageSession(["productor"]);
  const { locale, d, tr } = await i18nFor(s.locale);
  const rows = await listInbox(s);
  const n = d.notifications;

  const items: InboxItem[] = rows.map((it) => {
    const p = it.params;
    const ref = String(p.ref_number ?? "").padStart(6, "0");
    const assigned = it.kind === "referral_assigned";
    return {
      id: String(it.id),
      title: assigned ? n.assigned_title : it.kind === "referral_unassigned" ? n.unassigned_title : it.kind,
      body: assigned
        ? tr("notifications.assigned_body", {
            ref_number: ref,
            clinic_name: String(p.clinic_name ?? ""),
            patient_short_name: String(p.patient_short_name ?? ""),
          })
        : tr("notifications.unassigned_body", { ref_number: ref }),
      createdIso: it.created_at,
      createdText: formatDateTime(it.created_at, locale),
      unread: !it.read_at,
      kind: assigned ? "assigned" : "unassigned",
      // Solo se abre si el referido sigue siendo suyo.
      href: assigned && it.referral && it.referral_id ? `/productor/referidos/${it.referral_id}` : null,
      status: it.referral ? { value: it.referral.status, label: d.status[it.referral.status] } : null,
      attemptsText: it.referral ? tr("notifications.attempts", { n: it.referral.attempts }) : null,
    };
  });

  return (
    <Inbox
      items={items}
      readOnly={Boolean(s.viewAs)}
      text={{
        title: n.title,
        subtitle: n.subtitle,
        tab_unread: n.tab_unread,
        tab_all: n.tab_all,
        mark_all: n.mark_all,
        empty: n.empty,
        empty_unread: n.empty_unread,
        now_status: n.now_status,
        open: n.open,
        unread_sr: n.unread_sr,
        read_all_ok: n.read_all_ok,
        error: d.errors.internal_error,
      }}
    />
  );
}
