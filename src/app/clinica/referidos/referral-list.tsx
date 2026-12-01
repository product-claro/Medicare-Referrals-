"use client";

import { useRouter } from "next/navigation";
import { Button } from "antd";
import {
  ChipFiltro,
  GrupoChips,
  LISTA_TARJETAS_TEXTOS_EN,
  LISTA_TARJETAS_TEXTOS_ES,
  ListaTarjetas,
  PAGINADOR_TEXTOS_EN,
  PAGINADOR_TEXTOS_ES,
  PaginadorCompacto,
  Pila,
  TIPO,
  TINTA,
  VacioConMotivo,
} from "@arc2-0/claro-one-kit";
import { ReferralStatusTag } from "@/components/referral-status-tag";

export interface ReferralListRow {
  id: string;
  name: string;
  phone: string;
  refCode: string;
  registered: string;
  status: string;
  statusLabel: string;
  /** Pares etiqueta/valor ya traducidos y formateados (inscrito: plan y fechas; no inscrito: motivo). */
  data: { label: string; value: string }[];
}

interface Labels {
  title: string;
  total: string;
  filterLabel: string;
  filterAll: string;
  empty: string;
  emptyFiltered: string;
  registered: string;
  pageOf: string;
  prev: string;
  next: string;
  register: string;
}

const fill = (t: string, vars: Record<string, string | number>) =>
  t.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));

// El filtro y la pagina viajan en la URL (?status=&page=), nunca datos del paciente.
function listHref(status: string | null, page = 1): string {
  const qs = new URLSearchParams();
  if (status) qs.set("status", status);
  if (page > 1) qs.set("page", String(page));
  const str = qs.toString();
  return `/clinica/referidos${str ? `?${str}` : ""}`;
}

export function ReferralList({
  locale,
  rows,
  status,
  page,
  pageSize,
  total,
  statuses,
  labels,
}: {
  locale: "es" | "en";
  rows: ReferralListRow[];
  status: string | null;
  page: number;
  pageSize: number;
  total: number;
  statuses: { value: string; label: string }[];
  labels: Labels;
}) {
  const router = useRouter();
  const go = (st: string | null, p = 1) => router.push(listHref(st, p));
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <Pila gap="md">
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <h1 style={{ ...TIPO.headingL, color: TINTA.display, margin: 0 }}>{labels.title}</h1>
        <span style={{ ...TIPO.bodyS, color: TINTA.secundario }}>{labels.total}</span>
      </div>

      <GrupoChips nombre={labels.filterLabel}>
        <ChipFiltro presionado={!status} alPulsar={() => go(null)}>
          {labels.filterAll}
        </ChipFiltro>
        {statuses.map((st) => (
          <ChipFiltro key={st.value} presionado={status === st.value} alPulsar={() => go(st.value)}>
            {st.label}
          </ChipFiltro>
        ))}
      </GrupoChips>

      <ListaTarjetas<ReferralListRow>
        filas={rows}
        clave={(r) => r.id}
        textos={locale === "en" ? LISTA_TARJETAS_TEXTOS_EN : LISTA_TARJETAS_TEXTOS_ES}
        vacio={
          <VacioConMotivo
            titulo={labels.title}
            motivo={status ? labels.emptyFiltered : labels.empty}
            acciones={
              status ? (
                <Button onClick={() => go(null)}>{labels.filterAll}</Button>
              ) : (
                <Button type="primary" onClick={() => router.push("/clinica")}>
                  {labels.register}
                </Button>
              )
            }
          />
        }
        tarjeta={{
          primario: (r) => r.name,
          nombre: (r) => r.name,
          secundario: (r) => (
            <>
              <span style={{ display: "block" }}>{r.phone}</span>
              <span style={{ display: "block", color: TINTA.tenue }}>
                <span style={{ ...TIPO.numericM, fontSize: "inherit" }}>{r.refCode}</span> · {labels.registered} {r.registered}
              </span>
            </>
          ),
          estado: (r) => <ReferralStatusTag status={r.status} label={r.statusLabel} />,
          datos: (r) => r.data.map((x) => ({ etiqueta: x.label, valor: x.value || "—" })),
          alAbrir: (r) => router.push(`/clinica/referidos/${r.id}`),
        }}
        pie={
          pages > 1 ? (
            <PaginadorCompacto
              pagina={page}
              tamano={pageSize}
              total={total}
              alCambiar={(p) => go(status, p)}
              textos={{
                ...(locale === "en" ? PAGINADOR_TEXTOS_EN : PAGINADOR_TEXTOS_ES),
                posicion: (p, n) => fill(labels.pageOf, { page: p, pages: n }),
                anterior: labels.prev,
                siguiente: labels.next,
              }}
            />
          ) : undefined
        }
      />
    </Pila>
  );
}
