"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Form, Input } from "antd";
import { TIPO, TINTA } from "@arc2-0/claro-one-kit";
import { AuthCard, ClaroMark } from "@/app/(public)/login/login-form";

interface Labels {
  title: string;
  hint: string;
  current: string;
  next: string;
  confirm: string;
  submit: string;
  mismatch: string;
  logout: string;
  errors: Record<string, string>;
}

interface Values {
  current_password?: string;
  new_password?: string;
  confirm?: string;
}

export function ChangePasswordForm({ home, labels }: { home: string; labels: Labels }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // Los campos conservan required/minLength nativos (el navegador valida antes de enviar, como antes);
  // la coincidencia de las dos contrasenas nuevas se revisa aqui.
  async function onSubmit(f: Values) {
    setError(null);
    if (f.new_password !== f.confirm) {
      setError(labels.mismatch);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current_password: f.current_password, new_password: f.new_password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const code: string = data?.error?.code ?? "internal_error";
        setError(labels.errors[code] ?? labels.errors.internal_error ?? code);
        setBusy(false);
        return;
      }
      router.replace(home);
      router.refresh();
    } catch {
      setError(labels.errors.internal_error ?? "Error");
      setBusy(false);
    }
  }

  // Igual que LogoutButton: revoca la sesion en el servidor y vuelve al login.
  async function logout() {
    setLeaving(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <AuthCard>
      <div style={{ marginBottom: 24 }}>
        <ClaroMark />
      </div>
      <h1 style={{ ...TIPO.headingL, color: TINTA.display, margin: 0 }}>{labels.title}</h1>
      <p style={{ ...TIPO.bodyM, color: TINTA.secundario, margin: "4px 0 24px" }}>{labels.hint}</p>

      <Form layout="vertical" requiredMark={false} onFinish={onSubmit} size="large">
        <Form.Item name="current_password" label={labels.current}>
          <Input.Password autoComplete="current-password" required />
        </Form.Item>
        <Form.Item name="new_password" label={labels.next}>
          <Input.Password autoComplete="new-password" minLength={10} required />
        </Form.Item>
        <Form.Item name="confirm" label={labels.confirm}>
          <Input.Password autoComplete="new-password" minLength={10} required />
        </Form.Item>
        {error && <Alert type="error" showIcon title={error} role="alert" style={{ marginBottom: 16 }} />}
        <Button type="primary" htmlType="submit" size="large" block loading={busy}>
          {labels.submit}
        </Button>
      </Form>

      <Button block size="large" onClick={logout} loading={leaving} style={{ marginTop: 16 }}>
        {labels.logout}
      </Button>
    </AuthCard>
  );
}
