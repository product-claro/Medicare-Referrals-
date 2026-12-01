import { requirePageSession } from "@/lib/auth/guard";
import { i18nFor } from "@/i18n/server";
import { formatDateTime, formatPhone, formatYmd } from "@/i18n/format";
import { listQuerySchema } from "@/lib/referrals/schemas";
import { listReferrals } from "@/lib/referrals/service";
import { ALL_STATUSES } from "@/lib/referrals/transitions";
import type { ClinicReferral } from "../types";
import { ReferralList, type ReferralListRow } from "./referral-list";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

// Criterio UI 3: vista de resultado para la clinica. Solo ve los referidos de su clinica (scope.ts).
export default async function ReferidosPage(
  props: {
    searchParams: Promise<{ status?: string; page?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const s = await requirePageSession(["clinica"]);
  const { locale, d, tr } = await i18nFor(s.locale);

  const status = (ALL_STATUSES as readonly string[]).includes(searchParams.status ?? "")
    ? (searchParams.status as (typeof ALL_STATUSES)[number])
    : undefined;
  const parsedPage = Number(searchParams.page);
  const page = Number.isInteger(parsedPage) && parsedPage >= 1 && parsedPage <= 10_000 ? parsedPage : 1;

  const q = listQuerySchema.parse({ ...(status ? { status } : {}), page, page_size: PAGE_SIZE });
  const res = await listReferrals(s, q);
  const items = res.items as unknown as ClinicReferral[];

  const reasonLabel = (r: ClinicReferral) =>
    r.close_reason ? (locale === "en" ? r.close_reason.label_en : r.close_reason.label_es) : null;

  // Las fechas y el telefono se formatean aqui (zona APP_TIMEZONE del servidor); el cliente solo pinta.
  const rows: ReferralListRow[] = items.map((r) => ({
    id: r.id,
    name: `${r.first_name} ${r.last_name}`,
    phone: formatPhone(r.phone),
    refCode: r.ref_code,
    registered: r.created_by_name
      ? `${formatDateTime(r.created_at, locale)} · ${d.clinic.list.registered_by}: ${r.created_by_name}`
      : formatDateTime(r.created_at, locale),
    status: r.status,
    statusLabel: d.status[r.status],
    data:
      r.status === "inscrito"
        ? [
            { label: d.clinic.list.plan, value: r.plan_name ?? "" },
            { label: d.clinic.list.enrollment_date, value: formatYmd(r.enrollment_date, locale) },
            { label: d.clinic.list.effective_date, value: formatYmd(r.effective_date, locale) },
            { label: d.clinic.list.producer, value: r.producer_name ?? "" },
          ]
        : r.status === "no_inscrito" && reasonLabel(r)
          ? [{ label: d.clinic.list.reason, value: reasonLabel(r)! }]
          : [],
  }));

  return (
    <ReferralList
      locale={locale}
      rows={rows}
      status={status ?? null}
      page={page}
      pageSize={PAGE_SIZE}
      total={res.total}
      statuses={ALL_STATUSES.map((st) => ({ value: st, label: d.status[st] }))}
      labels={{
        title: d.clinic.list.title,
        total: tr("clinic.list.total", { count: res.total }),
        filterLabel: d.clinic.list.filter_label,
        filterAll: d.clinic.list.filter_all,
        empty: d.clinic.list.empty,
        emptyFiltered: d.clinic.list.empty_filtered,
        registered: d.clinic.list.registered,
        pageOf: d.clinic.list.page_of,
        prev: d.clinic.list.prev,
        next: d.clinic.list.next,
        register: d.clinic.nav.register,
      }}
    />
  );
}
