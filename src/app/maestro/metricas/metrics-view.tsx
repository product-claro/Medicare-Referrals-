"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Form, Input, Space } from "antd";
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
import type { getMetrics } from "@/lib/metrics";
import { RateBar } from "@/components/rate-bar";

type MetricsData = Awaited<ReturnType<typeof getMetrics>>;
type Counts = Pick<
  NonNullable<MetricsData["totals"]>,
  | "arrived"
  | "unassigned"
  | "in_progress"
  | "closed"
  | "enrolled"
  | "not_enrolled"
  | "close_rate_pct"
>;
type ClinicRow = MetricsData["by_clinic"][number];
type ProducerRow = MetricsData["by_producer"][number];
type MM = Dictionary["master"]["metrics"];

interface Props {
  data: MetricsData;
  mm: MM;
  producerType: Dictionary["producer_type"];
  locale: Locale;
  from?: string;
  to?: string;
  invalidRange: boolean;
  /** Textos ya resueltos en el servidor ("Meta 30%", "Línea base 18%"). */
  targetText: string;
  baselineText: string;
}

const num = (v: number) => (
  <span style={{ fontVariantNumeric: "tabular-nums" }}>{v}</span>
);

export function MetricsView({
  data,
  mm,
  producerType,
  locale,
  from,
  to,
  invalidRange,
  targetText,
  baselineText,
}: Props) {
  const router = useRouter();
  const id = useId();
  const [fromV, setFromV] = useState(from ?? "");
  const [toV, setToV] = useState(to ?? "");
  const target = data.target_close_rate_pct;
  const t = data.totals;
  const textosTarjeta =
    locale === "en" ? LISTA_TARJETAS_TEXTOS_EN : LISTA_TARJETAS_TEXTOS_ES;

  function apply() {
    const qs = new URLSearchParams();
    if (fromV) qs.set("from", fromV);
    if (toV) qs.set("to", toV);
    const str = qs.toString();
    router.push(`/maestro/metricas${str ? `?${str}` : ""}`);
  }

  function clear() {
    setFromV("");
    setToV("");
    router.push("/maestro/metricas");
  }

  // Columnas de conteo comunes a las dos tablas.
  function countColumns<T extends Counts>(): ColumnsType<T> {
    const c = (title: string, key: keyof Counts): ColumnsType<T>[number] => ({
      title,
      key,
      align: "right",
      render: (_, r) => num(r[key] as number),
    });
    return [
      c(mm.arrived, "arrived"),
      c(mm.unassigned, "unassigned"),
      c(mm.in_progress, "in_progress"),
      c(mm.closed, "closed"),
      c(mm.enrolled, "enrolled"),
      c(mm.not_enrolled, "not_enrolled"),
      {
        title: mm.close_rate,
        key: "close_rate",
        render: (_, r) => (
          <RateBar
            pct={r.close_rate_pct}
            target={target}
            mm={mm}
            size="small"
          />
        ),
      },
    ];
  }

  // En el celular: tarjeta con hasta 4 datos; sin asignar y cerrados van en la linea secundaria.
  const cardData = (r: Counts) => [
    { etiqueta: mm.arrived, valor: num(r.arrived) },
    { etiqueta: mm.in_progress, valor: num(r.in_progress) },
    { etiqueta: mm.enrolled, valor: num(r.enrolled) },
    { etiqueta: mm.not_enrolled, valor: num(r.not_enrolled) },
  ];
  const cardSecondary = (r: Counts, prefix?: string) => (
    <>
      {prefix ? `${prefix} · ` : ""}
      {mm.unassigned}: {r.unassigned} · {mm.closed}: {r.closed}
      <div style={{ marginTop: 8 }}>
        <RateBar pct={r.close_rate_pct} target={target} mm={mm} size="small" />
      </div>
    </>
  );

  const typeLabel = (p: ProducerRow) =>
    p.producer_type === "dependiente" || p.producer_type === "independiente"
      ? producerType[p.producer_type]
      : "";

  const clinicColumns: ColumnsType<ClinicRow> = [
    {
      title: mm.col_clinic,
      key: "name",
      render: (_, r) => (
        <span style={{ fontWeight: 500 }}>{r.clinic_name}</span>
      ),
    },
    ...countColumns<ClinicRow>(),
  ];
  const producerColumns: ColumnsType<ProducerRow> = [
    {
      title: mm.col_producer,
      key: "name",
      render: (_, r) => (
        <span style={{ fontWeight: 500 }}>{r.producer_name}</span>
      ),
    },
    { title: mm.col_type, key: "type", render: (_, r) => typeLabel(r) },
    ...countColumns<ProducerRow>(),
  ];

  const empty = (titulo: string) => (
    <VacioConMotivo sinTarjeta titulo={titulo} motivo={mm.empty} />
  );

  const tiles: Array<[string, number]> = t
    ? [
        [mm.arrived, t.arrived],
        [mm.unassigned, t.unassigned],
        [mm.in_progress, t.in_progress],
        [mm.closed, t.closed],
        [mm.enrolled, t.enrolled],
        [mm.not_enrolled, t.not_enrolled],
      ]
    : [];

  return (
    <Space orientation="vertical" size="large" style={{ width: "100%" }}>
      <TarjetaSuave>
        <Form layout="inline" requiredMark={false} style={{ rowGap: 12 }}>
          <Form.Item label={mm.from} htmlFor={`${id}-from`}>
            <Input
              id={`${id}-from`}
              type="date"
              value={fromV}
              onChange={(e) => setFromV(e.target.value)}
              onPressEnter={apply}
            />
          </Form.Item>
          <Form.Item label={mm.to} htmlFor={`${id}-to`}>
            <Input
              id={`${id}-to`}
              type="date"
              value={toV}
              onChange={(e) => setToV(e.target.value)}
              onPressEnter={apply}
            />
          </Form.Item>
          <Form.Item>
            <Space wrap>
              <Button type="primary" onClick={apply}>
                {mm.apply}
              </Button>
              <Button onClick={clear}>{mm.clear}</Button>
            </Space>
          </Form.Item>
        </Form>
      </TarjetaSuave>

      {invalidRange && (
        <Alert role="alert" type="warning" showIcon title={mm.invalid_range} />
      )}

      <section aria-label={mm.totals}>
        <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
          {tiles.length > 0 && (
            <Cifras min={160}>
              {tiles.map(([label, value]) => (
                <TarjetaCifra
                  key={label}
                  etiqueta={label}
                  valor={value}
                  idioma={locale}
                  textos={
                    locale === "en"
                      ? TARJETA_CIFRA_TEXTOS_EN
                      : TARJETA_CIFRA_TEXTOS_ES
                  }
                />
              ))}
            </Cifras>
          )}
          <TarjetaSuave>
            <Space
              wrap
              style={{
                justifyContent: "space-between",
                width: "100%",
                marginBottom: 8,
              }}
            >
              <span style={{ ...TIPO.labelM, color: TINTA.primario }}>
                {mm.close_rate}
              </span>
              <span style={{ ...TIPO.bodyS, color: TINTA.secundario }}>
                {targetText} &middot; {baselineText}
              </span>
            </Space>
            <RateBar pct={t?.close_rate_pct ?? null} target={target} mm={mm} />
          </TarjetaSuave>
        </Space>
      </section>

      <Tabla<ClinicRow>
        rowKey="clinic_id"
        titulo={<h2 style={{ margin: 0, font: "inherit" }}>{mm.by_clinic}</h2>}
        columns={clinicColumns}
        dataSource={data.by_clinic}
        locale={{ emptyText: empty(mm.by_clinic) }}
        textosTarjeta={textosTarjeta}
        tarjeta={{
          primario: (r) => r.clinic_name,
          nombre: (r) => r.clinic_name,
          secundario: (r) => cardSecondary(r),
          datos: cardData,
        }}
      />

      <Tabla<ProducerRow>
        rowKey="producer_id"
        titulo={
          <h2 style={{ margin: 0, font: "inherit" }}>{mm.by_producer}</h2>
        }
        toolbar={
          <span style={{ ...TIPO.bodyS, color: TINTA.secundario }}>
            {mm.producer_note}
          </span>
        }
        columns={producerColumns}
        dataSource={data.by_producer}
        locale={{ emptyText: empty(mm.by_producer) }}
        textosTarjeta={textosTarjeta}
        tarjeta={{
          primario: (r) => r.producer_name,
          nombre: (r) => r.producer_name,
          secundario: (r) => cardSecondary(r, typeLabel(r) || undefined),
          datos: cardData,
        }}
      />
    </Space>
  );
}
