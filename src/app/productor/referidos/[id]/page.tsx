import { Alert, Card, Descriptions, Flex, Timeline } from "antd";
import { formatAddress } from "@/lib/address";
import { ArrowLeft } from "lucide-react";
import { TINTA, TIPO } from "@arc2-0/claro-one-kit";
import { notFound } from "next/navigation";
import { requirePageSession } from "@/lib/auth/guard";
import { ApiError } from "@/lib/errors";
import { parseId } from "@/lib/http";
import { getReferral, listEvents, listNotEnrolledReasons } from "@/lib/referrals/service";
import { appTimezone } from "@/lib/dates";
import { isFinal } from "@/lib/referrals/transitions";
import { i18nFor } from "@/i18n/server";
import { formatDateTime, formatPhone, formatYmd } from "@/i18n/format";
import { ReferralStatusTag } from "@/components/referral-status-tag";
import { NavButton } from "../../nav-button";
import { ReferralWork } from "./referral-work";
import type { ProducerReferral } from "../../types";

export const dynamic = "force-dynamic";

// Trabajar el referido. El alcance (producer_id propio) lo aplica scope.ts: uno ajeno responde 404.
export default async function ProductorReferidoDetalle(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const s = await requirePageSession(["productor"]);
  const { locale, d, tr } = await i18nFor(s.locale);

  let r: ProducerReferral;
  let events: Awaited<ReturnType<typeof listEvents>>["items"];
  try {
    const id = parseId(params.id);
    r = (await getReferral(s, id)) as unknown as ProducerReferral;
    events = (await listEvents(s, id)).items;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const dt = d.producer.detail;
  const final = isFinal(r.status);
  const reasons = final
    ? []
    : (await listNotEnrolledReasons()).map((x) => ({
        code: x.code,
        label: locale === "en" ? x.label_en : x.label_es,
        requires_detail: x.requires_detail,
      }));
  const reasonLabel = r.close_reason ? (locale === "en" ? r.close_reason.label_en : r.close_reason.label_es) : null;

  // Solo se muestran los datos que existen (igual que antes); la API decide que campos trae.
  const rows: { label: string; value: React.ReactNode }[] = [
    { label: dt.patient, value: `${r.first_name} ${r.last_name}` },
    { label: dt.phone, value: formatPhone(r.phone) },
    { label: dt.address, value: formatAddress(r.address) },
    { label: dt.clinic, value: r.clinic.name },
    { label: dt.event, value: r.event_name },
    { label: dt.attempts, value: String(r.contact_attempts) },
    ...(r.assigned_at ? [{ label: dt.assigned_on, value: formatDateTime(r.assigned_at, locale) }] : []),
    ...(r.status === "inscrito"
      ? [
          { label: dt.plan, value: r.plan_name },
          { label: dt.enrollment_date, value: formatYmd(r.enrollment_date, locale) },
          { label: dt.effective_date, value: formatYmd(r.effective_date, locale) },
        ]
      : []),
    ...(r.status === "no_inscrito" ? [{ label: dt.reason, value: reasonLabel }] : []),
    { label: dt.reason_detail, value: r.close_reason_detail },
    ...(r.closed_at ? [{ label: dt.closed_on, value: formatDateTime(r.closed_at, locale) }] : []),
  ].filter((x) => Boolean(x.value));

  // Historial de gestiones: cada intento (contesto / no contesto) y el cierre, con fecha, hora y nota.
  // Sale de referral_events, que es de solo insercion: no se puede editar ni borrar.
  const tz = appTimezone();
  let n = 0;
  const history = events
    .filter((e) => ["contactado", "sin_contacto", "inscrito", "no_inscrito"].includes(e.event_type))
    .map((e) => {
      const isAttempt = e.event_type === "contactado" || e.event_type === "sin_contacto";
      if (isAttempt) n += 1;
      return {
        key: e.id,
        color: e.event_type === "inscrito" ? "green" : e.event_type === "no_inscrito" ? "red" : e.event_type === "contactado" ? "blue" : "gray",
        content: (
          <div>
            <div style={{ fontWeight: 500 }}>
              {isAttempt ? `${tr("producer.detail.attempt_n", { n })} · ` : ""}
              {d.master.events[e.event_type as keyof typeof d.master.events]}
            </div>
            <div style={{ fontSize: 12, color: "var(--claro-text-secondary, #4B5563)" }}>
              {formatDateTime(e.occurred_at, locale, tz)} · {e.actor.full_name}
            </div>
            {e.detail && <div style={{ whiteSpace: "pre-wrap" }}>{e.detail}</div>}
          </div>
        ),
      };
    })
    .reverse();

  return (
    <div style={{ maxWidth: 880, display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <NavButton type="link" href="/productor" icon={<ArrowLeft size={16} aria-hidden />} style={{ paddingInline: 0, minHeight: 44 }}>
          {dt.back}
        </NavButton>
      </div>
      <Flex wrap justify="space-between" align="flex-start" gap={12}>
        <h1 style={{ ...TIPO.headingL, color: TINTA.primario, margin: 0 }}>{tr("producer.detail.title", { ref_code: r.ref_code })}</h1>
        <ReferralStatusTag status={r.status} label={d.status[r.status]} />
      </Flex>

      <Card size="small">
        <Descriptions
          layout="vertical"
          size="small"
          colon={false}
          column={{ xs: 1, sm: 1, md: 2, lg: 2, xl: 2, xxl: 2 }}
          items={rows.map((x, i) => ({ key: String(i), label: x.label, children: x.value }))}
        />
      </Card>

      <Alert type="warning" showIcon role="note" title={dt.medicare_note} />

      {final ? (
        <Alert type="info" showIcon role="status" title={d.producer.work.closed_note} />
      ) : (
        <ReferralWork
          key={`${r.id}-${r.version}`}
          referralId={r.id}
          version={r.version}
          attempts={r.contact_attempts}
          reasons={reasons}
          text={{ w: d.producer.work, errors: d.errors }}
        />
      )}

      <Card size="small" title={dt.history_title}>
        {history.length === 0 ? (
          <p style={{ margin: 0, color: "var(--claro-text-secondary, #4B5563)" }}>{dt.history_empty}</p>
        ) : (
          <Timeline items={history} />
        )}
      </Card>
    </div>
  );
}
