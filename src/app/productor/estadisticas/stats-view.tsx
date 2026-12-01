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
import type { getProducerStats } from "@/lib/producer-stats";
import { RateBar } from "@/components/rate-bar";
import { DownloadExcelButton } from "@/components/download-excel-button";

type Stats = Awaited<ReturnType<typeof getProducerStats>>;
type ReasonRow = Stats["not_enrolled_reasons"][number];

interface Props {
  data: Stats;
  st: Dictionary["producer"]["stats"];
  errors: Record<string, string>;
  locale: Locale;
  from?: string;
  to?: string;
  invalidRange: boolean;
}

export function StatsView({ data, st, errors, locale, from, to, invalidRange }: Props) {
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
    </Space>
  );
}
