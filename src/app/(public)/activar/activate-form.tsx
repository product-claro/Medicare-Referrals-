"use client";

import { useState } from "react";
import { Alert, Button, Form, Input, Result } from "antd";
import { TIPO, TINTA } from "@arc2-0/claro-one-kit";
import { AuthCard } from "../login/login-form";

interface Labels {
  title: string;
  hint: string;
  email: string;
  next: string;
  confirm: string;
  submit: string;
  mismatch: string;
  invalid_title: string;
  invalid_hint: string;
  done_title: string;
  done_hint: string;
  go_login: string;
  errors: Record<string, string>;
}

interface Values {
  new_password?: string;
  confirm?: string;
}

export function ActivateForm({ token, valid, email, labels }: { token: string; valid: boolean; email: string | null; labels: Labels }) {
  const [state, setState] = useState<"form" | "done" | "invalid">(valid ? "form" : "invalid");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(f: Values) {
    setError(null);
    if (f.new_password !== f.confirm) {
      setError(labels.mismatch);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, new_password: f.new_password }),
      });
      if (res.ok) {
        setState("done");
      } else {
        const data = await res.json().catch(() => ({}));
        const code: string = data?.error?.code ?? "internal_error";
        if (code === "token_invalid") setState("invalid");
        else setError(labels.errors[code] ?? labels.errors.internal_error ?? code);
      }
    } catch {
      setError(labels.errors.internal_error ?? "Error");
    }
    setBusy(false);
  }

  const loginButton = (
    <Button type="primary" size="large" href="/login" key="login">
      {labels.go_login}
    </Button>
  );

  if (state === "invalid") {
    return (
      <AuthCard>
        <Result status="warning" title={labels.invalid_title} subTitle={labels.invalid_hint} extra={loginButton} />
      </AuthCard>
    );
  }
  if (state === "done") {
    return (
      <AuthCard>
        <Result status="success" title={labels.done_title} subTitle={labels.done_hint} extra={loginButton} />
      </AuthCard>
    );
  }

  return (
    <AuthCard>
      <h1 style={{ ...TIPO.headingL, color: TINTA.display, margin: 0 }}>{labels.title}</h1>
      <p style={{ ...TIPO.bodyM, color: TINTA.secundario, margin: "4px 0 24px" }}>{labels.hint}</p>
      <Form layout="vertical" requiredMark={false} onFinish={onSubmit} size="large">
        {email && (
          <Form.Item label={labels.email}>
            {/* Visible para que el gestor de contrasenas guarde la cuenta correcta. */}
            <Input value={email} readOnly autoComplete="username" />
          </Form.Item>
        )}
        <Form.Item name="new_password" label={labels.next}>
          <Input.Password autoComplete="new-password" minLength={10} required autoFocus />
        </Form.Item>
        <Form.Item name="confirm" label={labels.confirm}>
          <Input.Password autoComplete="new-password" minLength={10} required />
        </Form.Item>
        {error && <Alert type="error" showIcon title={error} role="alert" style={{ marginBottom: 16 }} />}
        <Button type="primary" htmlType="submit" size="large" block loading={busy}>
          {labels.submit}
        </Button>
      </Form>
    </AuthCard>
  );
}
