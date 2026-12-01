"use client";

import { Progress, Space, Tag } from "antd";
import { TINTA } from "@arc2-0/claro-one-kit";

export interface RateBarText {
  no_rate: string;
  reached: string;
  below: string;
  close_rate: string;
  /** Con {target}, p. ej. "Meta {target}%". */
  target: string;
}

// Indicador de la tasa de cierre con la meta como linea de referencia (no valida ni bloquea nada).
export function RateBar({
  pct,
  target,
  mm,
  size = "medium",
}: {
  pct: number | null;
  target: number;
  mm: RateBarText;
  size?: "medium" | "small";
}) {
  if (pct === null)
    return <span style={{ color: TINTA.tenue }}>{mm.no_rate}</span>;
  const reached = pct >= target;
  return (
    <div style={{ minWidth: 150 }}>
      <Space
        size="small"
        wrap
        style={{ justifyContent: "space-between", width: "100%" }}
      >
        <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
          {pct.toFixed(1)}%
        </span>
        <Tag
          color={reached ? "success" : "warning"}
          style={{ marginInlineEnd: 0 }}
        >
          {reached ? mm.reached : mm.below}
        </Tag>
      </Space>
      <div
        style={{ position: "relative" }}
        role="img"
        aria-label={`${mm.close_rate}: ${pct.toFixed(1)}%. ${mm.target.replace("{target}", String(target))}`}
      >
        <Progress
          percent={Math.min(100, pct)}
          showInfo={false}
          size={size}
          status="normal"
          strokeColor={
            reached
              ? "var(--claro-feedback-success, #15803D)"
              : "var(--claro-feedback-warning, #B45309)"
          }
        />
        {/* Marca de la meta sobre la barra. */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: "50%",
            left: `${target}%`,
            width: 2,
            height: 12,
            transform: "translate(-1px, -50%)",
            background: TINTA.primario,
          }}
        />
      </div>
    </div>
  );
}

