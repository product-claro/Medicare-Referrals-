"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, Form, Input, theme } from "antd";
import { AREA_TACTIL, TIPO, TINTA } from "@arc2-0/claro-one-kit";

interface Labels {
  appName: string;
  title: string;
  email: string;
  emailPlaceholder: string;
  password: string;
  submit: string;
  submitting: string;
  language: string;
  errors: Record<string, string>;
}

export function LoginForm({ locale, labels }: { locale: "es" | "en"; labels: Labels }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Sin reglas de antd: igual que antes (noValidate), el servidor decide y responde con su codigo de error.
  async function onSubmit(form: { email?: string; password?: string }) {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.email ?? "", password: form.password ?? "" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code: string = data?.error?.code ?? "internal_error";
        setError(labels.errors[code] ?? labels.errors.internal_error ?? code);
        setBusy(false);
        return;
      }
      router.replace(data.home);
      router.refresh();
    } catch {
      setError(labels.errors.internal_error ?? "Error");
      setBusy(false);
    }
  }

  async function setLocale(next: "es" | "en") {
    if (next === locale) return;
    try {
      const res = await fetch("/api/me/locale", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      });
      if (!res.ok) throw new Error("locale");
    } catch {
      // Respaldo si el endpoint aun no existe: la cookie lang tambien la lee el servidor.
      document.cookie = `lang=${next}; path=/; max-age=31536000; samesite=lax`;
    }
    router.refresh();
  }

  return (
    <AuthCard>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <h1 style={{ ...TIPO.headingL, color: TINTA.display, margin: 0 }}>{labels.appName}</h1>
        {/* El logo (/claro-logo.svg) no se muestra aqui: el proxy lo protege tras la sesion. */}
        <div role="group" aria-label={labels.language} style={{ display: "flex", gap: 4, flexShrink: 0 }}>
          {(["es", "en"] as const).map((l) => (
            <Button
              key={l}
              size="small"
              type={l === locale ? "primary" : "default"}
              aria-pressed={l === locale}
              onClick={() => setLocale(l)}
              style={{ ...AREA_TACTIL, textTransform: "uppercase" }}
            >
              {l}
            </Button>
          ))}
        </div>
      </div>
      <h2 style={{ ...TIPO.bodyL, color: TINTA.secundario, margin: "4px 0 24px" }}>{labels.title}</h2>

      <Form layout="vertical" requiredMark={false} onFinish={onSubmit} noValidate size="large">
        <Form.Item name="email" label={labels.email}>
          <Input type="email" autoComplete="username" inputMode="email" autoFocus placeholder={labels.emailPlaceholder} />
        </Form.Item>
        <Form.Item name="password" label={labels.password}>
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        {error && <Alert type="error" showIcon title={error} role="alert" style={{ marginBottom: 16 }} />}
        <Button type="primary" htmlType="submit" size="large" block loading={busy}>
          {busy ? labels.submitting : labels.submit}
        </Button>
      </Form>
    </AuthCard>
  );
}

/** Pantalla de acceso: una tarjeta centrada. La comparte la de cambio de contrasena. */
export function AuthCard({ children }: { children: React.ReactNode }) {
  const { token } = theme.useToken();
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "32px 16px",
        background: token.colorBgLayout,
      }}
    >
      <Card style={{ width: "100%", maxWidth: 400 }} styles={{ body: { padding: token.paddingLG } }}>
        {children}
      </Card>
    </main>
  );
}

/** Logo de Claro: el SVG es blanco sobre transparente, asi que se usa como mascara y se pinta con el color de marca. */
export function ClaroMark() {
  const { token } = theme.useToken();
  return (
    <span
      role="img"
      aria-label="Claro"
      style={{
        display: "block",
        width: 86,
        height: 28,
        background: token.colorPrimary,
        WebkitMask: 'url("/claro-logo.svg") no-repeat center / contain',
        mask: 'url("/claro-logo.svg") no-repeat center / contain',
      }}
    />
  );
}
