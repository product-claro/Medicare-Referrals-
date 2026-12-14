"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Button, Col, Form, Input, Row, Select, Space } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  LISTA_TARJETAS_TEXTOS_EN,
  LISTA_TARJETAS_TEXTOS_ES,
  PAGINADOR_TEXTOS_EN,
  PAGINADOR_TEXTOS_ES,
  TINTA,
  Tabla,
  TarjetaSuave,
  VacioConMotivo,
} from "@arc2-0/claro-one-kit";
import { formatDateTime, formatPhone } from "@/i18n/format";
import type { Locale } from "@/i18n/config";
import type { ReferralStatusValue } from "@/lib/referrals/transitions";
import { ReferralStatusTag } from "@/components/referral-status-tag";
import { DownloadExcelButton } from "@/components/download-excel-button";
import { AssignControl } from "../assign-control";
import { fmt, type MasterReferral, type ProducerOption, type UiText } from "../types";

/** Filtros no sensibles: viajan en la URL (GET), como antes. */
export interface ExplorerFilters {
  status?: string;
  clinicId?: string;
  producerId?: string;
  from?: string;
  to?: string;
}

interface Props {
  initial: MasterReferral[];
  total: number;
  page: number;
  pageSize: number;
  filters: ExplorerFilters;
  statuses: readonly ReferralStatusValue[];
  clinics: { id: string; name: string }[];
  producersAll: { id: string; name: string }[];
  producers: ProducerOption[];
  text: UiText;
  locale: Locale;
  timezone: string;
}

const OPEN = ["asignado", "contactado", "sin_contacto"];

function filterQuery(f: ExplorerFilters): URLSearchParams {
  const qs = new URLSearchParams();
  if (f.status) qs.set("status", f.status);
  if (f.clinicId) qs.set("clinic_id", f.clinicId);
  if (f.producerId) qs.set("producer_id", f.producerId);
  if (f.from) qs.set("from", f.from);
  if (f.to) qs.set("to", f.to);
  return qs;
}

function hrefFor(f: ExplorerFilters, page: number): string {
  const qs = filterQuery(f);
  if (page > 1) qs.set("page", String(page));
  const str = qs.toString();
  return `/maestro/referidos${str ? `?${str}` : ""}`;
}

// Lista de referidos con una sola barra de filtros: los filtros (estado, clinica, productor, fechas)
// van en la URL; la busqueda por nombre/telefono se hace por POST (nada del paciente viaja en la URL).
// Asignacion / reasignacion desde la fila con el mismo patron selector + boton.
export function ReferralsExplorer({
  initial,
  total,
  page,
  pageSize,
  filters,
  statuses,
  clinics,
  producersAll,
  producers,
  text,
  locale,
  timezone,
}: Props) {
  const router = useRouter();
  const id = useId();
  const m = text.m;
  const r = m.referrals;
  const [results, setResults] = useState<{ items: MasterReferral[]; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [phone, setPhone] = useState("");
  const [f, setF] = useState<ExplorerFilters>(filters);

  const shown = results ? results.items : initial;
  const shownTotal = results ? results.total : total;

  async function onSearch() {
    if (busy) return;
    const body: Record<string, string> = {};
    if (first.trim()) body.first_name = first.trim();
    if (last.trim()) body.last_name = last.trim();
    if (phone.trim().replace(/\D/g, "").length >= 3) body.phone = phone.trim();
    if (Object.keys(body).length === 0) {
      setError(r.search_need_criteria);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/referrals/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, page: 1, page_size: 50 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code: string = data?.error?.code ?? "internal_error";
        setError(text.errors[code] ?? text.errors.internal_error ?? code);
      } else {
        setResults({ items: data.items as MasterReferral[], total: Number(data.total) || 0 });
      }
    } catch {
      setError(text.errors.internal_error ?? "Error");
    }
    setBusy(false);
  }

  function applyFilters() {
    router.push(hrefFor(f, 1));
  }

  function clearSearch() {
    setResults(null);
    setFirst("");
    setLast("");
    setPhone("");
    setError(null);
  }

  function clearAll() {
    clearSearch();
    setF({});
    router.push("/maestro/referidos");
  }

  function replaceRow(updated: MasterReferral) {
    setResults((cur) => (cur ? { ...cur, items: cur.items.map((x) => (x.id === updated.id ? updated : x)) } : cur));
  }

  const patient = (x: MasterReferral) => `${x.first_name} ${x.last_name}`;
  // Clinica de origen y la persona de la clinica que registro al paciente.
  const clinicCell = (x: MasterReferral) => (
    <div>
      <div>{x.clinic.name}</div>
      {x.created_by && (
        <div style={{ color: TINTA.secundario, fontSize: 12 }}>
          {r.registered_by}: {x.created_by.full_name}
        </div>
      )}
      {x.event_name && (
        <div style={{ color: TINTA.secundario, fontSize: 12 }}>
          {r.event_label}: {x.event_name}
        </div>
      )}
    </div>
  );
  const status = (x: MasterReferral) => <ReferralStatusTag status={x.status} label={text.status[x.status]} />;
  const producerCell = (x: MasterReferral) =>
    x.producer ? (
      <>
        {x.producer.full_name}{" "}
        <span style={{ color: TINTA.secundario, fontSize: 12 }}>({text.producerType[x.producer.producer_type]})</span>
      </>
    ) : (
      <span style={{ color: TINTA.secundario }}>{r.no_producer}</span>
    );
  const refLink = (x: MasterReferral) => (
    <Link href={`/maestro/referidos/${x.id}`} title={r.view}>
      {x.ref_code}
    </Link>
  );
  const actions = (x: MasterReferral) => {
    const mode = x.status === "nuevo" ? "assign" : OPEN.includes(x.status) ? "reassign" : null;
    if (!mode) return null;
    return (
      <AssignControl
        // La clave incluye la version: al cambiar el referido el control se reinicia.
        key={`${x.id}-${x.version}`}
        referralId={x.id}
        mode={mode}
        version={x.version}
        currentProducerId={x.producer?.id ?? null}
        producers={producers}
        text={text}
        compact
        onDone={(updated) => replaceRow(updated)}
      />
    );
  };

  const columns: ColumnsType<MasterReferral> = [
    {
      title: r.col_patient,
      key: "patient",
      render: (_, x) => (
        <div>
          <div style={{ fontWeight: 600 }}>{patient(x)}</div>
          <div style={{ color: TINTA.secundario, fontSize: 13 }}>{formatPhone(x.phone)}</div>
        </div>
      ),
    },
    { title: r.col_ref, key: "ref", render: (_, x) => refLink(x) },
    { title: r.col_status, key: "status", render: (_, x) => status(x) },
    { title: r.col_clinic, key: "clinic", render: (_, x) => clinicCell(x) },
    { title: r.col_producer, key: "producer", render: (_, x) => producerCell(x) },
    {
      title: r.col_created,
      key: "created",
      render: (_, x) => <span style={{ whiteSpace: "nowrap" }}>{formatDateTime(x.created_at, locale, timezone)}</span>,
    },
    { title: r.col_actions, key: "actions", width: 300, render: (_, x) => actions(x) },
  ];

  const paginadorTextos = locale === "en" ? PAGINADOR_TEXTOS_EN : PAGINADOR_TEXTOS_ES;
  // Paginacion del servidor (los filtros y la pagina van en la URL). La busqueda no pagina.
  const pagination =
    !results && total > pageSize
      ? {
          current: page,
          pageSize,
          total,
          showSizeChanger: false,
          showTotal: (t: number, [a, b]: [number, number]) => paginadorTextos.rango(a, b, t),
          onChange: (p: number) => router.push(hrefFor(filters, p)),
        }
      : false;

  const allOption = { value: "", label: r.all };
  const col = { xs: 24, sm: 12, lg: 6 };

  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      <TarjetaSuave>
        <Form
          layout="vertical"
          requiredMark={false}
          aria-label={r.filters_title}
          // Enter en un campo del paciente busca (POST); en una fecha, aplica los filtros.
        >
          <Row gutter={[12, 0]}>
            <Col {...col}>
              <Form.Item label={r.first_name} htmlFor={`${id}-first`}>
                <Input
                  id={`${id}-first`}
                  value={first}
                  onChange={(e) => setFirst(e.target.value)}
                  onPressEnter={onSearch}
                  maxLength={80}
                  autoComplete="off"
                />
              </Form.Item>
            </Col>
            <Col {...col}>
              <Form.Item label={r.last_name} htmlFor={`${id}-last`}>
                <Input
                  id={`${id}-last`}
                  value={last}
                  onChange={(e) => setLast(e.target.value)}
                  onPressEnter={onSearch}
                  maxLength={80}
                  autoComplete="off"
                />
              </Form.Item>
            </Col>
            <Col {...col}>
              <Form.Item label={r.phone} htmlFor={`${id}-phone`}>
                <Input
                  id={`${id}-phone`}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onPressEnter={onSearch}
                  inputMode="tel"
                  maxLength={40}
                  autoComplete="off"
                />
              </Form.Item>
            </Col>
            <Col {...col}>
              <Form.Item label={r.status} htmlFor={`${id}-status`}>
                <Select
                  id={`${id}-status`}
                  value={f.status ?? ""}
                  onChange={(v: string) => setF((cur) => ({ ...cur, status: v || undefined }))}
                  options={[allOption, ...statuses.map((st) => ({ value: st, label: text.status[st] }))]}
                />
              </Form.Item>
            </Col>
            <Col {...col}>
              <Form.Item label={r.clinic} htmlFor={`${id}-clinic`}>
                <Select
                  id={`${id}-clinic`}
                  value={f.clinicId ?? ""}
                  onChange={(v: string) => setF((cur) => ({ ...cur, clinicId: v || undefined }))}
                  showSearch={{ optionFilterProp: "label" }}
                  options={[allOption, ...clinics.map((c) => ({ value: c.id, label: c.name }))]}
                />
              </Form.Item>
            </Col>
            <Col {...col}>
              <Form.Item label={r.producer} htmlFor={`${id}-producer`}>
                <Select
                  id={`${id}-producer`}
                  value={f.producerId ?? ""}
                  onChange={(v: string) => setF((cur) => ({ ...cur, producerId: v || undefined }))}
                  showSearch={{ optionFilterProp: "label" }}
                  options={[allOption, ...producersAll.map((p) => ({ value: p.id, label: p.name }))]}
                />
              </Form.Item>
            </Col>
            <Col {...col}>
              <Form.Item label={r.from} htmlFor={`${id}-from`}>
                <Input
                  id={`${id}-from`}
                  type="date"
                  value={f.from ?? ""}
                  onChange={(e) => setF((cur) => ({ ...cur, from: e.target.value || undefined }))}
                  onPressEnter={applyFilters}
                />
              </Form.Item>
            </Col>
            <Col {...col}>
              <Form.Item label={r.to} htmlFor={`${id}-to`}>
                <Input
                  id={`${id}-to`}
                  type="date"
                  value={f.to ?? ""}
                  onChange={(e) => setF((cur) => ({ ...cur, to: e.target.value || undefined }))}
                  onPressEnter={applyFilters}
                />
              </Form.Item>
            </Col>
          </Row>
          <Space wrap>
            <Button type="primary" onClick={onSearch} loading={busy} disabled={busy}>
              {busy ? r.searching : r.search}
            </Button>
            <Button onClick={applyFilters}>{r.apply}</Button>
            <Button onClick={clearAll}>{r.clear}</Button>
            {results && <Button onClick={clearSearch}>{r.search_clear}</Button>}
            {/* Usa los filtros ya aplicados (los de la URL), no los que se estan editando. */}
            <DownloadExcelButton
              query={filterQuery(filters).toString()}
              label={r.download}
              hint={r.download_hint}
              errors={text.errors}
            />
          </Space>
          {error && (
            <Alert role="alert" type="warning" showIcon title={error} style={{ marginTop: 12 }} />
          )}
        </Form>
      </TarjetaSuave>

      <Tabla<MasterReferral>
        rowKey="id"
        toolbar={
          <span aria-live="polite" style={{ color: TINTA.secundario }}>
            {results ? fmt(r.search_results, { count: shownTotal }) : fmt(r.total, { count: shownTotal })}
          </span>
        }
        columns={columns}
        dataSource={shown}
        pagination={pagination}
        textosPaginador={paginadorTextos}
        textosTarjeta={locale === "en" ? LISTA_TARJETAS_TEXTOS_EN : LISTA_TARJETAS_TEXTOS_ES}
        locale={{ emptyText: <VacioConMotivo sinTarjeta titulo={r.title} motivo={r.empty} /> }}
        tarjeta={{
          primario: (x) => patient(x),
          nombre: (x) => patient(x),
          secundario: (x) => (
            <>
              {formatPhone(x.phone)} · {refLink(x)}
            </>
          ),
          estado: (x) => status(x),
          datos: (x) => [
            { etiqueta: r.col_clinic, valor: clinicCell(x) },
            { etiqueta: r.col_producer, valor: producerCell(x) },
            { etiqueta: r.col_created, valor: formatDateTime(x.created_at, locale, timezone) },
          ],
          acciones: (x) => <div style={{ width: "100%" }}>{actions(x)}</div>,
        }}
      />
    </Space>
  );
}
