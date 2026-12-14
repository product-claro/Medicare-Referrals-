"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Form, Input, Select, Space } from "antd";
import Link from "next/link";
import type { ColumnsType } from "antd/es/table";
import {
  Cifras,
  LISTA_TARJETAS_TEXTOS_EN,
  LISTA_TARJETAS_TEXTOS_ES,
  TARJETA_CIFRA_TEXTOS_EN,
  TARJETA_CIFRA_TEXTOS_ES,
  TINTA,
  TIPO,
  Tabla,
  TarjetaCifra,
  TarjetaSuave,
  VacioConMotivo,
} from "@arc2-0/claro-one-kit";
import type { Dictionary } from "@/i18n/t";
import type { Locale } from "@/i18n/config";
import type { getProducerClients, getProducerStats } from "@/lib/producer-stats";
import { formatDateTime, formatPhone } from "@/i18n/format";
import { ReferralStatusTag } from "@/components/referral-status-tag";
import { RateBar } from "@/components/rate-bar";
import { DownloadExcelButton } from "@/components/download-excel-button";

type Stats = Awaited<ReturnType<typeof getProducerStats>>;
type ReasonRow = Stats["not_enrolled_reasons"][number];
type Clients = Awaited<ReturnType<typeof getProducerClients>>;
type ClientRow = Clients["items"][number];

interface Props {
  data: Stats;
  clients: Clients;
  statusLabels: Dictionary["status"];
  reasonLabels: Record<string, string>;
  st: Dictionary["producer"]["stats"];
  errors: Record<string, string>;
  locale: Locale;
  from?: string;
  to?: string;
  invalidRange: boolean;
}

export function StatsView({ data, clients, statusLabels, reasonLabels, st, errors, locale, from, to, invalidRange }: Props) {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const router = useRouter();
  const id = useId();
  const [fromV, setFromV] = useState(from ?? "");
  const [toV, setToV] = useState(to ?? "");
  const target = data.target_close_rate_pct;

  function go(f: string, t: string) {
    const qs = new URLSearchParams();
    if (f) qs.set("from", f);
    if (t) qs.set("to", t);
    const str = qs.toString();
    router.push(`/productor/estadisticas${str ? `?${str}` : ""}`);
  }

  function clear() {
    setFromV("");
    setToV("");
    go("", "");
  }

  const tiles: Array<[string, number | null]> = [
    [st.assigned, data.assigned],
    [st.pending, data.pending],
    [st.contacted, data.contacted],
    [st.enrolled, data.enrolled],
    [st.not_enrolled, data.not_enrolled],
    [st.attempts, data.attempts],
    [st.avg_attempts, data.avg_attempts],
  ];

  const reasonLabel = (r: ReasonRow) => (locale === "en" ? r.label_en : r.label_es);
  const columns: ColumnsType<ReasonRow> = [
    { title: st.reason, key: "reason", render: (_, r) => reasonLabel(r) },
    {
      title: st.count,
      key: "count",
      align: "right",
      render: (_, r) => <span style={{ fontVariantNumeric: "tabular-nums" }}>{r.count}</span>,
    },
  ];

  // Estado de cada cliente
  const shownClients = statusFilter ? clients.items.filter((c) => c.status === statusFilter) : clients.items;
  const statusOptions = [...new Set(clients.items.map((c) => c.status))].map((v) => ({
    value: v,
    label: statusLabels[v as keyof typeof statusLabels],
  }));
  const muted = { color: TINTA.secundario, fontSize: 12 } as const;
  const lastAttempt = (c: ClientRow) =>
    c.last_attempt ? (
      <div>
        <div style={{ whiteSpace: "nowrap" }}>
          {formatDateTime(c.last_attempt.at, locale)} · {statusLabels[c.last_attempt.result as keyof typeof statusLabels]}
        </div>
        {c.last_attempt.note && <div style={{ ...muted, maxWidth: 280, whiteSpace: "pre-wrap" }}>{c.last_attempt.note}</div>}
      </div>
    ) : (
      <span style={muted}>{st.no_attempts}</span>
    );
  const result = (c: ClientRow) =>
    c.status === "inscrito" ? c.plan_name : c.status === "no_inscrito" && c.close_reason_code ? reasonLabels[c.close_reason_code] : null;
  const clientColumns: ColumnsType<ClientRow> = [
    {
      title: st.col_client,
      key: "client",
      render: (_, c) => (
        <div>
          <Link href={`/productor/referidos/${c.id}`} style={{ fontWeight: 500 }}>
            {c.name}
          </Link>
          <div style={muted}>
            {c.ref_code} · {formatPhone(c.phone)}
          </div>
          <div style={muted}>
            {c.clinic}
            {c.event_name ? ` · ${c.event_name}` : ""}
          </div>
        </div>
      ),
    },
    { title: st.col_status, key: "status", render: (_, c) => <ReferralStatusTag status={c.status} label={statusLabels[c.status]} /> },
    {
      title: st.col_attempts,
      key: "attempts",
      align: "right",
      sorter: (a, b) => a.attempts - b.attempts,
      render: (_, c) => <span style={{ fontVariantNumeric: "tabular-nums" }}>{c.attempts}</span>,
    },
    { title: st.col_last_attempt, key: "last", render: (_, c) => lastAttempt(c) },
    {
      title: st.col_assigned,
      key: "assigned",
      render: (_, c) => <span style={{ whiteSpace: "nowrap" }}>{c.assigned_at ? formatDateTime(c.assigned_at, locale) : ""}</span>,
    },
    { title: st.col_result, key: "result", render: (_, c) => result(c) ?? "" },
  ];

  return (
    <Space orientation="vertical" size="large" style={{ width: "100%" }}>
      <TarjetaSuave>
        <Form layout="inline" requiredMark={false} style={{ rowGap: 12 }}>
          <Form.Item label={st.from} htmlFor={`${id}-from`}>
            <Input
              id={`${id}-from`}
              type="date"
              value={fromV}
              onChange={(e) => setFromV(e.target.value)}
              onPressEnter={() => go(fromV, toV)}
            />
          </Form.Item>
          <Form.Item label={st.to} htmlFor={`${id}-to`}>
            <Input
              id={`${id}-to`}
              type="date"
              value={toV}
              onChange={(e) => setToV(e.target.value)}
              onPressEnter={() => go(fromV, toV)}
            />
          </Form.Item>
          <Form.Item>
            <Space wrap>
              <Button type="primary" onClick={() => go(fromV, toV)}>
                {st.apply}
              </Button>
              <Button onClick={clear}>{st.clear}</Button>
              {/* El Excel usa el rango ya aplicado (el de la URL), igual que las cifras de abajo. */}
              <DownloadExcelButton
                query={new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) }).toString()}
                label={st.download}
                hint={st.download_hint}
                errors={errors}
              />
            </Space>
          </Form.Item>
        </Form>
      </TarjetaSuave>

      {invalidRange && <Alert role="alert" type="warning" showIcon title={st.invalid_range} />}

      <Cifras min={160}>
        {tiles.map(([label, value]) => (
          <TarjetaCifra
            key={label}
            etiqueta={label}
            valor={value}
            idioma={locale}
            textos={locale === "en" ? TARJETA_CIFRA_TEXTOS_EN : TARJETA_CIFRA_TEXTOS_ES}
          />
        ))}
      </Cifras>

      <TarjetaSuave>
        <Space wrap style={{ justifyContent: "space-between", width: "100%", marginBottom: 8 }}>
          <span style={{ ...TIPO.labelM, color: TINTA.primario }}>{st.close_rate}</span>
          <span style={{ ...TIPO.bodyS, color: TINTA.secundario }}>
            {st.close_rate_hint} &middot; {st.target.replace("{target}", String(target))}
          </span>
        </Space>
        <RateBar pct={data.close_rate_pct} target={target} mm={st} />
      </TarjetaSuave>

      <Tabla<ReasonRow>
        rowKey="code"
        titulo={<h2 style={{ margin: 0, font: "inherit" }}>{st.reasons_title}</h2>}
        columns={columns}
        dataSource={data.not_enrolled_reasons}
        locale={{ emptyText: <VacioConMotivo sinTarjeta titulo={st.reasons_title} motivo={st.reasons_empty} /> }}
        textosTarjeta={locale === "en" ? LISTA_TARJETAS_TEXTOS_EN : LISTA_TARJETAS_TEXTOS_ES}
        tarjeta={{
          primario: (r) => reasonLabel(r),
          nombre: (r) => reasonLabel(r),
          secundario: (r) => `${st.count}: ${r.count}`,
        }}
      />

      <Tabla<ClientRow>
        rowKey="id"
        titulo={
          <div>
            <h2 style={{ margin: 0, font: "inherit" }}>{st.clients_title}</h2>
            <div style={{ ...TIPO.bodyS, color: TINTA.secundario, fontWeight: 400 }}>{st.clients_hint}</div>
          </div>
        }
        toolbar={
          <Select
            aria-label={st.filter_status}
            style={{ minWidth: 180 }}
            value={statusFilter}
            onChange={(v: string) => setStatusFilter(v)}
            options={[{ value: "", label: st.all_statuses }, ...statusOptions]}
          />
        }
        columns={clientColumns}
        dataSource={shownClients}
        pagination={{ pageSize: 25, hideOnSinglePage: true }}
        locale={{ emptyText: <VacioConMotivo sinTarjeta titulo={st.clients_title} motivo={st.clients_empty} /> }}
        textosTarjeta={locale === "en" ? LISTA_TARJETAS_TEXTOS_EN : LISTA_TARJETAS_TEXTOS_ES}
        tarjeta={{
          primario: (c) => <Link href={`/productor/referidos/${c.id}`}>{c.name}</Link>,
          nombre: (c) => c.name,
          secundario: (c) => `${c.ref_code} · ${formatPhone(c.phone)}`,
          estado: (c) => <ReferralStatusTag status={c.status} label={statusLabels[c.status]} />,
          datos: (c) => [
            { etiqueta: st.col_attempts, valor: c.attempts },
            { etiqueta: st.col_last_attempt, valor: lastAttempt(c) },
            ...(result(c) ? [{ etiqueta: st.col_result, valor: result(c) }] : []),
          ],
        }}
      />
      {clients.truncated && <Alert type="info" showIcon title={st.clients_truncated} />}
    </Space>
  );
}
