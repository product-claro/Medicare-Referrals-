import Link from "next/link";
import { formatAddress } from "@/lib/address";
import { notFound } from "next/navigation";
import { Alert, Card, Descriptions, Timeline } from "antd";
import { requirePageSession } from "@/lib/auth/guard";
import { ApiError } from "@/lib/errors";
import { parseId } from "@/lib/http";
import { appTimezone } from "@/lib/dates";
import { listProducers } from "@/lib/directory";
import { getReferral, listEvents, loadReasons } from "@/lib/referrals/service";
import { i18nFor } from "@/i18n/server";
import { formatDateTime, formatPhone, formatYmd } from "@/i18n/format";
import { ReferralStatusTag } from "@/components/referral-status-tag";
import { AssignControl } from "../../assign-control";
import type { MasterReferral, ProducerOption, UiText } from "../../types";

export const dynamic = "force-dynamic";

interface Detail extends MasterReferral {
  close_reason: { code: string; label_es: string; label_en: string } | null;
  close_reason_detail: string | null;
  plan_name: string | null;
  enrollment_date: string | null;
  effective_date: string | null;
  created_by: { id: string; full_name: string };
  assigned_by: { id: string; full_name: string } | null;
  assigned_at: string | null;
  closed_by: { id: string; full_name: string } | null;
  closed_at: string | null;
}

// Detalle completo con linea de tiempo de auditoria y reasignacion.
// Componente de servidor: usa antd directo (sin `Componente.Sub`, que no cruza al cliente).
export default async function MaestroReferidoDetalle(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const s = await requirePageSession(["maestro"]);
  const { locale, d, tr } = await i18nFor(s.locale);
  const tz = appTimezone();

  let r: Detail;
  let events: Awaited<ReturnType<typeof listEvents>>["items"];
  try {
    const id = parseId(params.id);
    r = (await getReferral(s, id)) as unknown as Detail;
    events = (await listEvents(s, id)).items;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const [producers, reasons] = await Promise.all([listProducers("true"), loadReasons()]);

  const text: UiText = { m: d.master, common: d.common, status: d.status, producerType: d.producer_type, errors: d.errors };
  const m = d.master;
  const reasonLabel = (c: { label_es: string; label_en: string } | null | undefined) =>
    c ? (locale === "en" ? c.label_en : c.label_es) : null;
  const roleLabel = (role: string) =>
    role === "clinica" ? m.detail.role_clinica : role === "maestro" ? m.detail.role_maestro : m.detail.role_productor;

  // Solo las filas con valor (igual que antes: una fila vacia no se muestra).
  const rows: Array<[string, React.ReactNode]> = [
    [m.detail.patient, `${r.first_name} ${r.last_name}`],
    [m.detail.phone, formatPhone(r.phone)],
    [m.detail.address, formatAddress(r.address) || null],
    [m.detail.clinic, r.clinic.name],
    [m.detail.event, r.event_name],
    [m.detail.producer, r.producer ? `${r.producer.full_name} (${d.producer_type[r.producer.producer_type]})` : null],
    [m.detail.producer_phone, r.producer?.phone ? formatPhone(r.producer.phone) : null],
    [m.detail.attempts, r.status === "nuevo" ? null : String(r.contact_attempts)],
    [
      m.detail.registered_on,
      `${formatDateTime(r.created_at, locale, tz)} ${tr("master.detail.by", { actor: r.created_by.full_name })}`,
    ],
    [
      m.detail.assigned_on,
      r.assigned_at
        ? `${formatDateTime(r.assigned_at, locale, tz)}${
            r.assigned_by ? ` ${tr("master.detail.by", { actor: r.assigned_by.full_name })}` : ""
          }`
        : null,
    ],
    ...(r.status === "inscrito"
      ? ([
          [m.detail.plan, r.plan_name],
          [m.detail.enrollment_date, formatYmd(r.enrollment_date, locale)],
          [m.detail.effective_date, formatYmd(r.effective_date, locale)],
        ] as Array<[string, React.ReactNode]>)
      : []),
    [m.detail.reason, r.status === "no_inscrito" ? reasonLabel(r.close_reason) : null],
    [m.detail.reason_detail, r.close_reason_detail],
    [
      m.detail.closed_on,
      r.closed_at
        ? `${formatDateTime(r.closed_at, locale, tz)}${
            r.closed_by ? ` ${tr("master.detail.by", { actor: r.closed_by.full_name })}` : ""
          }`
        : null,
    ],
  ];
  const detailItems = rows
    .filter(([, value]) => Boolean(value))
    .map(([label, value]) => ({ key: label, label, children: value }));

  const mode = r.status === "nuevo" ? "assign" : ["asignado", "contactado", "sin_contacto"].includes(r.status) ? "reassign" : null;

  const timelineItems = events.map((e) => {
    const reason = e.close_reason_code ? reasonLabel(reasons.get(e.close_reason_code)) : null;
    return {
      key: e.id,
      color: "blue",
      content: (
        <div>
          <div style={{ fontWeight: 500 }}>{m.events[e.event_type]}</div>
          <div style={{ fontSize: 12, color: "var(--claro-text-secondary, #4B5563)" }}>
            {formatDateTime(e.occurred_at, locale, tz)} &middot;{" "}
            {tr("master.detail.by", { actor: `${e.actor.full_name} (${roleLabel(e.actor.role)})` })}
          </div>
          {e.to_producer && <div>{tr("master.detail.to_producer", { producer: e.to_producer.full_name })}</div>}
          {e.from_producer && (
            <div style={{ fontSize: 12, color: "var(--claro-text-secondary, #4B5563)" }}>
              {tr("master.detail.from_producer", { producer: e.from_producer.full_name })}
            </div>
          )}
          {reason && <div>{tr("master.detail.reason_label", { reason })}</div>}
          {e.detail && <div>{e.detail}</div>}
        </div>
      ),
    };
  });

  return (
    <div className="space-y-4">
      <Link href="/maestro/referidos" className="inline-flex min-h-touch items-center text-base font-medium">
        &larr; {m.detail.back}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">{tr("master.detail.title", { ref_code: r.ref_code })}</h1>
        <ReferralStatusTag status={r.status} label={d.status[r.status]} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Card>
            <Descriptions column={1} size="small" items={detailItems} />
          </Card>

          <Card title={mode === "assign" ? m.detail.assign_title : m.detail.reassign_title}>
            {mode ? (
              <AssignControl
                key={`${r.id}-${r.version}`}
                referralId={r.id}
                mode={mode}
                version={r.version}
                currentProducerId={r.producer?.id ?? null}
                producers={producers.items as unknown as ProducerOption[]}
                text={text}
                withNote={mode === "reassign"}
              />
            ) : (
              <Alert type="info" showIcon title={m.detail.closed_note} />
            )}
          </Card>
        </div>

        <Card title={m.detail.timeline_title}>
          {events.length === 0 ? (
            <p style={{ margin: 0, color: "var(--claro-text-secondary, #4B5563)" }}>{m.detail.timeline_empty}</p>
          ) : (
            <Timeline items={timelineItems} />
          )}
        </Card>
      </div>
    </div>
  );
}
