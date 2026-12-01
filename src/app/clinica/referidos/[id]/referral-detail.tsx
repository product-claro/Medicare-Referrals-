"use client";

import Link from "next/link";
import { Descriptions } from "antd";
import { ArrowLeft } from "lucide-react";
import { AREA_TACTIL, Ico, Pila, TarjetaSuave, TIPO, TINTA } from "@arc2-0/claro-one-kit";
import { ReferralStatusTag } from "@/components/referral-status-tag";

export function ReferralDetail({
  title,
  back,
  status,
  statusLabel,
  rows,
}: {
  title: string;
  back: string;
  status: string;
  statusLabel: string;
  rows: { label: string; value: string }[];
}) {
  return (
    <Pila gap="md">
      <Link
        href="/clinica/referidos"
        style={{ ...AREA_TACTIL, minHeight: 44, display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 500, alignSelf: "flex-start" }}
      >
        <Ico de={ArrowLeft} size={18} aria-hidden />
        {back}
      </Link>

      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        <h1 style={{ ...TIPO.headingL, color: TINTA.display, margin: 0 }}>{title}</h1>
        <ReferralStatusTag status={status} label={statusLabel} />
      </div>

      <TarjetaSuave>
        <Descriptions
          column={1}
          layout="vertical"
          size="small"
          colon={false}
          styles={{
            label: { ...TIPO.bodyS, color: TINTA.secundario, paddingBottom: 2 },
            content: { ...TIPO.bodyM, color: TINTA.primario, paddingBottom: 12 },
          }}
          items={rows.map((r) => ({ key: r.label, label: r.label, children: r.value }))}
        />
      </TarjetaSuave>
    </Pila>
  );
}
