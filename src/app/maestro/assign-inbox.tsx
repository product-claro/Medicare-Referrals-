"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Button, Space, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  LISTA_TARJETAS_TEXTOS_EN,
  LISTA_TARJETAS_TEXTOS_ES,
  Tabla,
  TINTA,
  VacioConMotivo,
} from "@arc2-0/claro-one-kit";
import { formatDateTime, formatPhone } from "@/i18n/format";
import type { Locale } from "@/i18n/config";
import { AssignControl } from "./assign-control";
import { fmt, waitLabel, type MasterReferral, type ProducerOption, type UiText } from "./types";

interface Props {
  initial: MasterReferral[];
  producers: ProducerOption[];
  text: UiText;
  locale: Locale;
  timezone: string;
}

// Umbrales de espera para resaltar en la bandeja (solo visual, no cambia el orden ni bloquea nada):
// mas de 24 h sin asignar = advertencia (amarillo); mas de 48 h = critico (rojo).
const WAIT_WARNING_MIN = 24 * 60;
const WAIT_ERROR_MIN = 48 * 60;

function waitColor(minutes: number): string {
  if (minutes > WAIT_ERROR_MIN) return "error";
  if (minutes > WAIT_WARNING_MIN) return "warning";
  return "default";
}

// Criterio UI 2: asignar en 2 pasos o menos (elegir productor, confirmar). La fila desaparece al asignar.
export function AssignInbox({ initial, producers, text, locale, timezone }: Props) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [stale, setStale] = useState<Set<string>>(new Set());
  const m = text.m;

  const remove = (id: string) => setItems((cur) => cur.filter((r) => r.id !== id));

  if (items.length === 0) {
    return <VacioConMotivo titulo={m.inbox.title} motivo={m.inbox.empty} />;
  }

  const patient = (r: MasterReferral) => `${r.first_name} ${r.last_name}`;

  const waitTag = (r: MasterReferral) => {
    const minutes = r.waiting_minutes ?? 0;
    return (
      <Tag color={waitColor(minutes)} style={{ marginInlineEnd: 0, whiteSpace: "nowrap" }}>
        {waitLabel(minutes, m.wait)}
      </Tag>
    );
  };

  const refLink = (r: MasterReferral) => (
    <Link href={`/maestro/referidos/${r.id}`} title={m.inbox.view}>
      {r.ref_code}
    </Link>
  );

  const assignCell = (r: MasterReferral) =>
    stale.has(r.id) ? (
      <Space orientation="vertical" size="small" style={{ width: "100%" }}>
        <Alert role="alert" type="warning" showIcon title={text.errors.already_assigned} />
        <Space wrap size="small">
          <Button size="small" onClick={() => remove(r.id)}>
            {m.assign.dismiss}
          </Button>
          <Button size="small" onClick={() => router.refresh()}>
            {m.assign.reload}
          </Button>
        </Space>
      </Space>
    ) : (
      <AssignControl
        referralId={r.id}
        mode="assign"
        producers={producers}
        text={text}
        compact
        onDone={() => remove(r.id)}
        onConflict={(code) => {
          if (code === "already_assigned") setStale((s) => new Set(s).add(r.id));
        }}
      />
    );

  const columns: ColumnsType<MasterReferral> = [
    {
      title: m.referrals.col_patient,
      key: "patient",
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{patient(r)}</div>
          <div style={{ color: TINTA.secundario, fontSize: 13 }}>{formatPhone(r.phone)}</div>
        </div>
      ),
    },
    { title: m.referrals.col_ref, key: "ref", render: (_, r) => refLink(r) },
    { title: m.inbox.clinic, key: "clinic", render: (_, r) => r.clinic.name },
    {
      title: m.inbox.registered,
      key: "registered",
      render: (_, r) => <span style={{ whiteSpace: "nowrap" }}>{formatDateTime(r.created_at, locale, timezone)}</span>,
    },
    { title: m.inbox.waiting, key: "waiting", render: (_, r) => waitTag(r) },
    { title: m.assign.producer_label, key: "assign", width: 300, render: (_, r) => assignCell(r) },
  ];

  return (
    <Tabla<MasterReferral>
      rowKey="id"
      toolbar={
        <span aria-live="polite" style={{ color: TINTA.secundario }}>
          {fmt(m.inbox.total, { count: items.length })}
        </span>
      }
      columns={columns}
      dataSource={items}
      pagination={items.length > 20 ? { pageSize: 20 } : false}
      textosTarjeta={locale === "en" ? LISTA_TARJETAS_TEXTOS_EN : LISTA_TARJETAS_TEXTOS_ES}
      tarjeta={{
        primario: (r) => patient(r),
        nombre: (r) => patient(r),
        secundario: (r) => (
          <>
            {formatPhone(r.phone)} · {refLink(r)}
          </>
        ),
        estado: (r) => waitTag(r),
        datos: (r) => [
          { etiqueta: m.inbox.clinic, valor: r.clinic.name },
          { etiqueta: m.inbox.registered, valor: formatDateTime(r.created_at, locale, timezone) },
        ],
        acciones: (r) => <div style={{ width: "100%" }}>{assignCell(r)}</div>,
      }}
    />
  );
}
