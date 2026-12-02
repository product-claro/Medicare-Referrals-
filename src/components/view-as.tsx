"use client";

import { useState } from "react";
import { App, Button } from "antd";
import { Eye } from "lucide-react";

// Botones de "Ver como" (solo administrador maestro). Tras cambiar la cookie se recarga la pagina
// completa: el layout de cada rol se arma en el servidor con la sesion efectiva.

async function call(method: "POST" | "DELETE", body?: unknown): Promise<{ ok: boolean; redirect?: string; code?: string }> {
  try {
    const res = await fetch("/api/view-as", {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = (await res.json().catch(() => ({}))) as { redirect?: string; error?: { code?: string } };
    return { ok: res.ok, redirect: data.redirect, code: data.error?.code };
  } catch {
    return { ok: false };
  }
}

export function ViewAsButton({
  kind,
  id,
  label,
  errorText,
  disabled,
}: {
  kind: "clinica" | "productor";
  id: string;
  label: string;
  errorText: (code?: string) => string;
  disabled?: boolean;
}) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="small"
      icon={<Eye size={14} />}
      loading={busy}
      disabled={disabled}
      onClick={async () => {
        setBusy(true);
        const r = await call("POST", { kind, id });
        if (r.ok) {
          window.location.href = r.redirect ?? "/";
          return;
        }
        setBusy(false);
        message.error(errorText(r.code));
      }}
    >
      {label}
    </Button>
  );
}

export function ViewAsBanner({ text, exitLabel }: { text: string; exitLabel: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900"
    >
      <span className="flex items-center gap-2">
        <Eye size={16} aria-hidden />
        {text}
      </span>
      <Button
        size="small"
        loading={busy}
        onClick={async () => {
          setBusy(true);
          const r = await call("DELETE");
          window.location.href = r.redirect ?? "/maestro";
        }}
      >
        {exitLabel}
      </Button>
    </div>
  );
}
