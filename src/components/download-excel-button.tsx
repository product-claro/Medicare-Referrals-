"use client";

import { useState } from "react";
import { App, Button } from "antd";
import { Download } from "lucide-react";

// Descarga GET /api/referrals/export con la query dada. Se baja por fetch (no con un <a href>) para
// poder mostrar el error de la API (p. ej. report_too_large) en vez de una pagina JSON.
export function DownloadExcelButton({
  query,
  label,
  hint,
  errors,
}: {
  /** Querystring sin "?" (filtros ya aplicados). */
  query: string;
  label: string;
  hint?: string;
  errors: Record<string, string>;
}) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);

  async function onClick() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/referrals/export${query ? `?${query}` : ""}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const code: string = data?.error?.code ?? "internal_error";
        message.error(errors[code] ?? errors.internal_error ?? code);
      } else {
        const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "referidos.xlsx";
        const url = URL.createObjectURL(await res.blob());
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }
    } catch {
      message.error(errors.internal_error ?? "Error");
    }
    setBusy(false);
  }

  return (
    <Button icon={<Download size={16} aria-hidden="true" />} onClick={onClick} loading={busy} disabled={busy} title={hint}>
      {label}
    </Button>
  );
}
