"use client";

import { useState } from "react";
import { Alert, App, Button, Form, Input, Modal, Space } from "antd";

// Piezas compartidas por las pantallas de administracion del maestro (productores, clinicas,
// usuarios de clinica, maestros): confirmacion antes de desactivar y modal de nueva contrasena.

export interface AdminCommonText {
  cancel: string;
  close: string;
  confirm_deactivate_title: string;
  confirm_deactivate_ok: string;
  reset_password: string;
  reset_password_title: string;
  reset_password_ok: string;
  new_password_label: string;
  new_password_hint: string;
  password_too_short: string;
  invite_sent_note: string;
  send_reset_link: string;
  reset_link_hint: string;
  reset_link_sent: string;
  reset_manual_hint: string;
}

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

/**
 * Desactivar pide confirmacion con la consecuencia explicita; activar se aplica directo (no quita
 * acceso a nadie). `run` hace la llamada y devuelve true si salio bien.
 */
export function useToggleActive(common: AdminCommonText) {
  const { modal } = App.useApp();
  return (opts: { name: string; active: boolean; consequence: string; run: () => Promise<boolean> }) => {
    if (!opts.active) {
      void opts.run();
      return;
    }
    modal.confirm({
      title: fill(common.confirm_deactivate_title, { name: opts.name }),
      content: opts.consequence,
      okText: common.confirm_deactivate_ok,
      okButtonProps: { danger: true },
      cancelText: common.cancel,
      onOk: async () => {
        await opts.run();
      },
    });
  };
}

/** Modal para fijar una contrasena nueva a un usuario. Llama PATCH /api/users/{id}. */
export function ResetPasswordModal({
  user,
  common,
  errorText,
  onClose,
}: {
  user: { id: string; name: string } | null;
  common: AdminCommonText;
  errorText: (code: string | undefined) => string;
  onClose: (changed: boolean) => void;
}) {
  const { message } = App.useApp();
  const [form] = Form.useForm<{ password: string }>();
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Opcion preferida: la persona elige su contrasena con un enlace por correo (nadie mas la conoce).
  async function sendLink() {
    if (!user || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/users/${user.id}/reset-link`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(errorText(data?.error?.code));
        return;
      }
      message.success(fill(common.reset_link_sent, { email: data.email ?? "" }));
      form.resetFields();
      onClose(true);
    } catch {
      setError(errorText(undefined));
    } finally {
      setSending(false);
    }
  }

  async function submit() {
    if (!user) return;
    const { password } = await form.validateFields();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ new_password: password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(errorText(data?.error?.code));
        return;
      }
      message.success(common.reset_password_ok);
      form.resetFields();
      onClose(true);
    } catch {
      setError(errorText(undefined));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={user !== null}
      title={user ? fill(common.reset_password_title, { name: user.name }) : ""}
      okText={common.reset_password}
      cancelText={common.cancel}
      confirmLoading={busy}
      onOk={submit}
      onCancel={() => {
        form.resetFields();
        setError(null);
        onClose(false);
      }}
      destroyOnHidden
    >
      <div style={{ marginBottom: 16 }}>
        <Button onClick={sendLink} loading={sending} disabled={sending || busy}>
          {common.send_reset_link}
        </Button>
        <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--ant-color-text-secondary, #6b7280)" }}>{common.reset_link_hint}</p>
      </div>
      <p style={{ margin: "0 0 8px", fontSize: 13, color: "var(--ant-color-text-secondary, #6b7280)" }}>{common.reset_manual_hint}</p>
      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item
          name="password"
          label={common.new_password_label}
          extra={common.new_password_hint}
          rules={[{ required: true, min: 10, message: common.password_too_short }]}
        >
          <Input.Password autoComplete="new-password" maxLength={200} />
        </Form.Item>
      </Form>
      {error && (
        <p role="alert" style={{ color: "var(--ant-color-error, #cf1322)", margin: 0 }}>
          {error}
        </p>
      )}
    </Modal>
  );
}

/** Llamada JSON a la API. Devuelve { ok, data } y nunca lanza. */
export async function callApi(
  url: string,
  method: "POST" | "PATCH",
  body: unknown,
): Promise<{ ok: boolean; data: Record<string, any> }> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, any>;
    return { ok: res.ok, data };
  } catch {
    return { ok: false, data: {} };
  }
}

/**
 * Popup de creacion: el formulario va como children (Form.Item con sus `name`). `submit` recibe los
 * valores y devuelve un error o, si se genero, la nota de contrasena temporal. Si hay nota, el popup
 * queda abierto mostrandola (se ve una sola vez) hasta que el maestro lo cierre.
 */
export function CreateModal<V extends object>({
  open,
  title,
  submitLabel,
  submittingLabel,
  createdOk,
  common,
  initialValues,
  submit,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  submitLabel: string;
  submittingLabel: string;
  createdOk: string;
  common: AdminCommonText;
  initialValues?: Partial<V>;
  submit: (values: V) => Promise<{ error?: string; tempNote?: string }>;
  onClose: (created: boolean) => void;
  children: React.ReactNode;
}) {
  const { message } = App.useApp();
  const [form] = Form.useForm<V>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tempNote, setTempNote] = useState<string | null>(null);

  function close(created: boolean) {
    form.resetFields();
    setError(null);
    setTempNote(null);
    onClose(created);
  }

  async function onOk() {
    const values = await form.validateFields();
    setBusy(true);
    setError(null);
    const r = await submit(values);
    setBusy(false);
    if (r.error) {
      setError(r.error);
      return;
    }
    if (r.tempNote) {
      setTempNote(r.tempNote);
      return;
    }
    message.success(createdOk);
    close(true);
  }

  return (
    <Modal
      open={open}
      title={title}
      onCancel={() => close(tempNote !== null)}
      destroyOnHidden
      footer={
        tempNote ? (
          <Button type="primary" onClick={() => close(true)}>
            {common.close}
          </Button>
        ) : (
          <Space>
            <Button onClick={() => close(false)}>{common.cancel}</Button>
            <Button type="primary" loading={busy} onClick={onOk}>
              {busy ? submittingLabel : submitLabel}
            </Button>
          </Space>
        )
      }
    >
      {tempNote ? (
        <Alert type="success" showIcon title={createdOk} description={tempNote} />
      ) : (
        <Form form={form} layout="vertical" requiredMark={false} initialValues={initialValues}>
          {children}
          {error && <Alert type="error" showIcon title={error} />}
        </Form>
      )}
    </Modal>
  );
}
