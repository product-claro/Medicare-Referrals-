import { requirePageSession } from "@/lib/auth/guard";
import { listNotifications, markAllRead } from "@/lib/notifications";
import { i18nFor } from "@/i18n/server";
import { formatDateTime } from "@/i18n/format";
import { NotificationList } from "./notification-list";

export const dynamic = "force-dynamic";

// Avisos de asignacion y reasignacion (sin numero de Medicare). Al abrir la pagina se marcan como leidos;
// esta vista conserva el resaltado de los que llegaron sin leer.
export default async function AvisosPage() {
  const s = await requirePageSession(["productor"]);
  const { locale, d, tr } = await i18nFor(s.locale);
  const { items, unread } = await listNotifications(s);
  if (unread > 0) await markAllRead(s);
  const n = d.notifications;

  const text = (kind: string, params: Record<string, string | number>) => {
    const ref = String(params.ref_number ?? "").padStart(6, "0");
    if (kind === "referral_assigned") {
      return tr("notifications.referral_assigned", {
        ref_number: ref,
        clinic_name: String(params.clinic_name ?? ""),
        patient_short_name: String(params.patient_short_name ?? ""),
      });
    }
    if (kind === "referral_unassigned") return tr("notifications.referral_unassigned", { ref_number: ref });
    return kind;
  };

  return (
    <NotificationList
      items={items.map((it) => ({
        id: String(it.id),
        text: text(it.kind, it.params),
        createdIso: it.created_at,
        createdText: formatDateTime(it.created_at, locale),
        unread: !it.read_at,
        referralHref: it.kind === "referral_assigned" && it.referral_id ? `/productor/referidos/${it.referral_id}` : null,
      }))}
      text={{ title: n.title, empty: n.empty, new: n.new, open_referral: n.open_referral }}
    />
  );
}
