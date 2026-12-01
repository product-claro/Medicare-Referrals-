import { requirePageSession } from "@/lib/auth/guard";
import { listMyReferrals } from "@/lib/referrals/service";
import { isFinal } from "@/lib/referrals/transitions";
import { i18nFor } from "@/i18n/server";
import { formatDateTime, formatPhone } from "@/i18n/format";
import { DownloadExcelButton } from "@/components/download-excel-button";
import { ReferralList, type ReferralCardItem } from "./referral-list";
import type { ProducerReferral } from "./types";

export const dynamic = "force-dynamic";

// Mis referidos asignados: activos primero (asignado, sin contacto, contactado), luego los cerrados.
export default async function ProductorHome() {
  const s = await requirePageSession(["productor"]);
  const { locale, d, tr } = await i18nFor(s.locale);
  const res = await listMyReferrals(s);
  const items = res.items as unknown as ProducerReferral[];
  const l = d.producer.list;

  // Los textos y fechas se arman en el servidor (zona APP_TIMEZONE); el cliente solo pinta.
  const toCard = (r: ProducerReferral): ReferralCardItem => ({
    id: r.id,
    refCode: r.ref_code,
    name: `${r.first_name} ${r.last_name}`,
    clinic: r.clinic.name,
    status: r.status,
    statusLabel: d.status[r.status],
    meta: `${l.attempts}: ${r.contact_attempts}${r.assigned_at ? ` · ${l.assigned_on}: ${formatDateTime(r.assigned_at, locale)}` : ""}`,
    phone: r.phone,
    phoneLabel: formatPhone(r.phone),
    final: isFinal(r.status),
  });
  const cards = items.map(toCard);

  return (
    <ReferralList
      active={cards.filter((c) => !c.final)}
      closed={cards.filter((c) => c.final)}
      actions={
        items.length > 0 ? (
          <DownloadExcelButton query="" label={l.download} hint={l.download_hint} errors={d.errors} />
        ) : undefined
      }
      text={{
        title: l.title,
        subtitle: l.subtitle,
        total: tr("producer.list.total", { count: res.total }),
        empty: l.empty,
        active_title: l.active_title,
        closed_title: l.closed_title,
        clinic: l.clinic,
        phone: l.phone,
        open: l.open,
      }}
    />
  );
}
