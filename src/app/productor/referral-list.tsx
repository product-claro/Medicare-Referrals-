"use client";

import { Flex, Grid } from "antd";
import { ChevronRight } from "lucide-react";
import { AREA_TACTIL, Ico, Pila, TarjetaSuave, TINTA, TIPO, VacioConMotivo } from "@arc2-0/claro-one-kit";
import { ReferralStatusTag } from "@/components/referral-status-tag";
import { NavButton } from "./nav-button";

export interface ReferralCardItem {
  id: string;
  refCode: string;
  name: string;
  clinic: string;
  status: string;
  statusLabel: string;
  meta: string;
  phone: string;
  phoneLabel: string;
  final: boolean;
}

export interface ReferralListText {
  title: string;
  subtitle: string;
  total: string;
  empty: string;
  active_title: string;
  closed_title: string;
  clinic: string;
  phone: string;
  open: string;
}

// Ancho maximo del contenido: la lista se diseno para el celular y en escritorio no debe estirarse.
export const PRODUCER_MAX_WIDTH = 880;

export function ReferralList({
  active,
  closed,
  text,
  actions,
}: {
  active: ReferralCardItem[];
  closed: ReferralCardItem[];
  text: ReferralListText;
  /** Botones extra bajo el titulo (p. ej. descargar Excel). */
  actions?: React.ReactNode;
}) {
  const screens = Grid.useBreakpoint();
  // En el celular el boton ocupa una linea completa (blanco grande para el dedo); en escritorio, su ancho natural.
  const mobile = screens.md === false;
  const btnStyle = mobile ? { ...AREA_TACTIL, flex: "1 1 100%" } : AREA_TACTIL;

  const card = (r: ReferralCardItem) => (
    <li key={r.id}>
      <TarjetaSuave size="small">
        <Flex justify="space-between" align="flex-start" gap={8}>
          <div style={{ minWidth: 0 }}>
            <div style={{ ...TIPO.bodyS, color: TINTA.tenue }}>{r.refCode}</div>
            <div style={{ ...TIPO.headingS, color: TINTA.primario, overflowWrap: "anywhere" }}>{r.name}</div>
            <div style={{ ...TIPO.bodyS, color: TINTA.secundario, overflowWrap: "anywhere" }}>
              {text.clinic}: {r.clinic}
            </div>
            {/* Solo el numero, sin enlace tel:: la app no esta integrada a ninguna telefonia. */}
            <div style={{ ...TIPO.bodyS, color: TINTA.secundario }}>
              {text.phone}: {r.phoneLabel}
            </div>
            <div style={{ ...TIPO.bodyS, color: TINTA.tenue, marginTop: 2 }}>{r.meta}</div>
          </div>
          <ReferralStatusTag status={r.status} label={r.statusLabel} />
        </Flex>
        <Flex gap={8} wrap style={{ marginTop: 12 }}>
          {r.final ? (
            <NavButton
              type="link"
              href={`/productor/referidos/${r.id}`}
              aria-label={`${text.open} ${r.refCode}`}
              icon={<Ico de={ChevronRight} />}
              iconPlacement="end"
              style={{ ...AREA_TACTIL, paddingInline: 0 }}
            >
              {text.open}
            </NavButton>
          ) : (
            <NavButton
              type="primary"
              size="large"
              href={`/productor/referidos/${r.id}`}
              aria-label={`${text.open} ${r.refCode}`}
              style={btnStyle}
            >
              {text.open}
            </NavButton>
          )}
        </Flex>
      </TarjetaSuave>
    </li>
  );

  const section = (title: string, items: ReferralCardItem[]) =>
    items.length > 0 && (
      <section aria-label={title}>
        <h2 style={{ ...TIPO.headingS, color: TINTA.primario, margin: "0 0 8px" }}>
          {title}
        </h2>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
          {items.map(card)}
        </ul>
      </section>
    );

  return (
    <div style={{ maxWidth: PRODUCER_MAX_WIDTH }}>
      <Pila gap="lg">
        <div>
          <Flex justify="space-between" align="baseline" gap={8} wrap>
            <h1 style={{ ...TIPO.headingL, color: TINTA.primario, margin: 0 }}>{text.title}</h1>
            <span style={{ ...TIPO.bodyS, color: TINTA.tenue }}>{text.total}</span>
          </Flex>
          <p style={{ ...TIPO.bodyM, color: TINTA.secundario, margin: "4px 0 0" }}>{text.subtitle}</p>
          {actions && <div style={{ marginTop: 12 }}>{actions}</div>}
        </div>
        {active.length === 0 && closed.length === 0 && <VacioConMotivo titulo={text.title} motivo={text.empty} />}
        {section(text.active_title, active)}
        {section(text.closed_title, closed)}
      </Pila>
    </div>
  );
}
