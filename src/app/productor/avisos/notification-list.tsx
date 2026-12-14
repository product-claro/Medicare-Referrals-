"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { App, Button, Flex, Segmented } from "antd";
import { ArrowRightLeft, CheckCheck, Inbox as InboxIcon } from "lucide-react";
import { Ico, ListaEnTarjeta, Pila, TINTA, TIPO, VacioConMotivo } from "@arc2-0/claro-one-kit";
import { ReferralStatusTag } from "@/components/referral-status-tag";
import type { ReferralStatusValue } from "@/lib/referrals/transitions";

export interface InboxItem {
  id: string;
  title: string;
  body: string;
  createdIso: string;
  createdText: string;
  unread: boolean;
  kind: "assigned" | "unassigned";
  href: string | null;
  status: { value: ReferralStatusValue; label: string } | null;
  attemptsText: string | null;
}

interface Text {
  title: string;
  subtitle: string;
  tab_unread: string;
  tab_all: string;
  mark_all: string;
  empty: string;
  empty_unread: string;
  now_status: string;
  open: string;
  unread_sr: string;
  read_all_ok: string;
  error: string;
}

async function post(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    return res.ok;
  } catch {
    return false;
  }
}

// Bandeja de entrada: como un correo. Lo no leido va en negrita con un punto azul (y "Sin leer" para el
// lector de pantalla); cada fila dice que paso, de quien es y como va ese referido ahora.
export function Inbox({ items, text, readOnly }: { items: InboxItem[]; text: Text; readOnly: boolean }) {
  const router = useRouter();
  const { message } = App.useApp();
  const unreadCount = items.filter((i) => i.unread).length;
  const [tab, setTab] = useState<"unread" | "all">(unreadCount > 0 ? "unread" : "all");
  const [busy, setBusy] = useState(false);
  const shown = tab === "unread" ? items.filter((i) => i.unread) : items;

  async function open(it: InboxItem) {
    if (!it.href) return;
    // Se marca leido al abrir. En "Ver como" (solo lectura) el servidor no deja marcar: se abre igual.
    if (it.unread && !readOnly) await post(`/api/notifications/${it.id}/read`);
    router.push(it.href);
  }

  async function markAll() {
    setBusy(true);
    const ok = await post("/api/notifications/read-all");
    setBusy(false);
    if (ok) {
      message.success(text.read_all_ok);
      setTab("all");
      router.refresh();
    } else message.error(text.error);
  }

  return (
    <div style={{ maxWidth: 880 }}>
      <Pila gap="md">
        <div>
          <h1 style={{ ...TIPO.headingL, color: TINTA.primario, margin: 0 }}>{text.title}</h1>
          <p style={{ ...TIPO.bodyM, color: TINTA.secundario, margin: "4px 0 0" }}>{text.subtitle}</p>
        </div>

        <Flex wrap gap={12} justify="space-between" align="center">
          <Segmented<"unread" | "all">
            value={tab}
            onChange={setTab}
            options={[
              { value: "unread", label: text.tab_unread.replace("{n}", String(unreadCount)) },
              { value: "all", label: text.tab_all.replace("{n}", String(items.length)) },
            ]}
          />
          {unreadCount > 0 && !readOnly && (
            <Button icon={<Ico de={CheckCheck} />} loading={busy} onClick={markAll}>
              {text.mark_all}
            </Button>
          )}
        </Flex>

        {shown.length === 0 ? (
          <VacioConMotivo titulo={text.title} motivo={tab === "unread" && items.length > 0 ? text.empty_unread : text.empty} />
        ) : (
          <ListaEnTarjeta etiqueta={text.title}>
            {shown.map((it) => (
              <InboxRow key={it.id} it={it} text={text} onOpen={() => open(it)} />
            ))}
          </ListaEnTarjeta>
        )}
      </Pila>
    </div>
  );
}

function InboxRow({ it, text, onOpen }: { it: InboxItem; text: Text; onOpen: () => void }) {
  const clickable = Boolean(it.href);
  const muted = { ...TIPO.bodyS, color: TINTA.secundario } as const;
  return (
    <li
      style={{
        listStyle: "none",
        display: "grid",
        gridTemplateColumns: "12px 28px minmax(0,1fr) auto",
        gap: 12,
        alignItems: "start",
        padding: "14px 16px",
        border: `1px solid ${it.unread ? "#C8D2FB" : "#F0F0F0"}`,
        borderRadius: 8,
        background: it.unread ? "#F5F7FF" : "#FFFFFF",
        cursor: clickable ? "pointer" : "default",
      }}
      onClick={clickable ? onOpen : undefined}
    >
      <span
        aria-hidden
        style={{ width: 8, height: 8, marginTop: 8, borderRadius: 999, background: it.unread ? "#1E3FCC" : "transparent" }}
      />
      <span style={{ marginTop: 2, color: it.kind === "assigned" ? "#1E3FCC" : TINTA.secundario }}>
        <Ico de={it.kind === "assigned" ? InboxIcon : ArrowRightLeft} />
      </span>
      <div style={{ minWidth: 0 }}>
        <div style={{ ...TIPO.bodyM, color: TINTA.primario, fontWeight: it.unread ? 700 : 500 }}>
          {it.unread && <span className="sr-only">{text.unread_sr}: </span>}
          {it.title}
        </div>
        <div style={{ ...TIPO.bodyM, color: TINTA.secundario }}>{it.body}</div>
        {it.status && (
          <Flex gap={8} align="center" wrap style={{ marginTop: 6 }}>
            <span style={muted}>{text.now_status}</span>
            <ReferralStatusTag status={it.status.value} label={it.status.label} />
            {it.attemptsText && <span style={muted}>{it.attemptsText}</span>}
          </Flex>
        )}
      </div>
      <Flex vertical align="end" gap={6}>
        <time dateTime={it.createdIso} style={{ ...muted, whiteSpace: "nowrap" }}>
          {it.createdText}
        </time>
        {clickable && (
          <Button
            size="small"
            type={it.unread ? "primary" : "default"}
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
          >
            {text.open}
          </Button>
        )}
      </Flex>
    </li>
  );
}
