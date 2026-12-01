import { notFound } from "next/navigation";
import { formatAddress } from "@/lib/address";
import { requirePageSession } from "@/lib/auth/guard";
import { ApiError } from "@/lib/errors";
import { parseId } from "@/lib/http";
import { getReferral } from "@/lib/referrals/service";
import { i18nFor } from "@/i18n/server";
import { formatDateTime, formatPhone, formatYmd } from "@/i18n/format";
import type { ClinicReferral } from "../../types";
import { ReferralDetail } from "./referral-detail";

export const dynamic = "force-dynamic";

// Detalle de un referido propio. Si es de otra clinica o no existe: 404 (no se revela su existencia).
export default async function ReferidoDetalle(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const s = await requirePageSession(["clinica"]);
  const { locale, d, tr } = await i18nFor(s.locale);

  let r: ClinicReferral;
  try {
    r = (await getReferral(s, parseId(params.id))) as unknown as ClinicReferral;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }

  const reason = r.close_reason ? (locale === "en" ? r.close_reason.label_en : r.close_reason.label_es) : null;
  // Solo filas con valor, en el mismo orden de antes; ya traducidas y formateadas en el servidor.
  const rows: { label: string; value: string }[] = [];
  const row = (label: string, value: string | null | undefined) => {
    if (value) rows.push({ label, value });
  };
  row(d.clinic.detail.patient, `${r.first_name} ${r.last_name}`);
  row(d.clinic.detail.phone, formatPhone(r.phone));
  row(d.clinic.detail.address, formatAddress(r.address));
  row(d.clinic.detail.registered_on, formatDateTime(r.created_at, locale));
  row(d.clinic.list.registered_by, r.created_by_name);
  if (r.status === "inscrito") {
    row(d.clinic.list.plan, r.plan_name);
    row(d.clinic.list.enrollment_date, formatYmd(r.enrollment_date, locale));
    row(d.clinic.list.effective_date, formatYmd(r.effective_date, locale));
    row(d.clinic.list.producer, r.producer_name);
  }
  if (r.status === "no_inscrito") row(d.clinic.list.reason, reason);
  if (r.closed_at) row(d.clinic.detail.closed_on, formatDateTime(r.closed_at, locale));

  return (
    <ReferralDetail
      title={tr("clinic.detail.title", { ref_code: r.ref_code })}
      back={d.clinic.detail.back}
      status={r.status}
      statusLabel={d.status[r.status]}
      rows={rows}
    />
  );
}
