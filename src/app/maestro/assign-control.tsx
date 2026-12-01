"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Form, Input, Select, Space } from "antd";
import { fmt, type MasterReferral, type ProducerOption, type UiText } from "./types";

interface Props {
  referralId: string;
  mode: "assign" | "reassign";
  /** Solo reasignar: version leida, para la concurrencia optimista (409 stale_version). */
  version?: number;
  currentProducerId?: string | null;
  producers: ProducerOption[];
  text: UiText;
  /** Muestra el campo de nota (reasignacion). */
  withNote?: boolean;
  compact?: boolean;
  /** Se llama tras asignar / reasignar con el referido actualizado. */
  onDone?: (r: MasterReferral, producerName: string) => void;
  /** Se llama si el servidor responde 409 (otro lo cambio antes). */
  onConflict?: (code: string) => void;
}

// Patron de dos pasos: 1) elegir productor, 2) confirmar con el boton. Sin modales.
export function AssignControl({
  referralId,
  mode,
  version,
  currentProducerId,
  producers,
  text,
  withNote,
  compact,
  onDone,
  onConflict,
}: Props) {
  const router = useRouter();
  const id = useId();
  const [producerId, setProducerId] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const a = text.m.assign;

  const options = producers.filter((p) => p.id !== currentProducerId);

  async function submit() {
    if (!producerId || busy) return;
    setBusy(true);
    setError(null);
    setOkMsg(null);
    try {
      const body =
        mode === "assign"
          ? { producer_id: producerId }
          : {
              producer_id: producerId,
              expected_version: version,
              ...(note.trim() ? { note: note.trim() } : {}),
            };
      const res = await fetch(`/api/referrals/${referralId}/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code: string = data?.error?.code ?? "internal_error";
        setError(text.errors[code] ?? text.errors.internal_error ?? code);
        setBusy(false);
        if (res.status === 409) onConflict?.(code);
        return;
      }
      const chosen = producers.find((p) => p.id === producerId);
      const name = chosen?.full_name ?? "";
      setOkMsg(fmt(mode === "assign" ? a.assigned_ok : a.reassigned_ok, { producer: name }));
      setProducerId("");
      setNote("");
      setBusy(false);
      onDone?.(data as MasterReferral, name);
      router.refresh();
    } catch {
      setError(text.errors.internal_error ?? "Error");
      setBusy(false);
    }
  }

  if (options.length === 0) {
    return <Alert type="info" showIcon title={a.no_producers} />;
  }

  const label = mode === "assign" ? a.assign : a.reassign;
  const busyLabel = mode === "assign" ? a.assigning : a.reassigning;

  const select = (
    <Select
      id={`${id}-p`}
      aria-label={a.producer_label}
      value={producerId || undefined}
      onChange={(v: string | undefined) => setProducerId(v ?? "")}
      disabled={busy}
      placeholder={a.placeholder}
      showSearch={{ optionFilterProp: "label" }}
      allowClear
      style={{ width: "100%", minWidth: compact ? 160 : undefined }}
      popupMatchSelectWidth={false}
      options={options.map((p) => ({
        value: p.id,
        label: fmt(a.option, {
          name: p.full_name,
          type: text.producerType[p.producer_type],
          load: p.open_load,
        }),
      }))}
    />
  );

  const button = (
    <Button type="primary" onClick={submit} disabled={!producerId || busy} loading={busy}>
      {busy ? busyLabel : label}
    </Button>
  );

  return (
    <Space orientation="vertical" size="small" style={{ width: "100%" }}>
      {compact ? (
        <Space.Compact block>
          {select}
          {button}
        </Space.Compact>
      ) : (
        <Form layout="vertical" component="div" requiredMark={false}>
          <Form.Item label={a.producer_label} htmlFor={`${id}-p`} style={{ marginBottom: 12 }}>
            {select}
          </Form.Item>
          {withNote && (
            <Form.Item label={a.note_label} htmlFor={`${id}-n`} extra={a.note_hint} style={{ marginBottom: 12 }}>
              <Input
                id={`${id}-n`}
                value={note}
                maxLength={500}
                onChange={(e) => setNote(e.target.value)}
                disabled={busy}
                autoComplete="off"
              />
            </Form.Item>
          )}
          {button}
        </Form>
      )}

      {error && <Alert role="alert" type="warning" showIcon title={error} />}
      {okMsg && <Alert role="status" type="success" showIcon title={okMsg} />}
    </Space>
  );
}
