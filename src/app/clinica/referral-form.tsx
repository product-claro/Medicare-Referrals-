"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Alert, Button, Col, Form, Input, Result, Row, Select, Space, Typography, type InputRef } from "antd";
import { TarjetaSuave, TIPO, TINTA } from "@arc2-0/claro-one-kit";
import { DEFAULT_STATE, US_STATES } from "@/lib/address";

interface Labels {
  title: string;
  hint: string;
  firstName: string;
  lastName: string;
  phone: string;
  phoneHint: string;
  addressLine1: string;
  addressLine1Placeholder: string;
  addressLine2: string;
  city: string;
  state: string;
  zip: string;
  invalidZip: string;
  note: string;
  submit: string;
  submitting: string;
  successTitle: string;
  successNumber: string;
  successHint: string;
  registerAnother: string;
  viewReferrals: string;
  required: string;
  invalidPhone: string;
  eventLabel: string;
  back: string;
  registeredInEvent: string;
  errors: Record<string, string>;
}

// Solo digitos del telefono nacional (10), sin el prefijo +1.
function nationalDigits(raw: string): string {
  let d = raw.replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("1")) d = d.slice(1);
  return d.slice(0, 10);
}

function maskPhone(d: string): string {
  if (d.length <= 3) return d;
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

export function ReferralForm({
  labels,
  eventName,
  onBack,
}: {
  labels: Labels;
  /** Modo evento (registro manual): todos los pacientes de esta pantalla quedan con este evento. */
  eventName?: string;
  onBack?: () => void;
}) {
  // Pacientes registrados en esta sesion del evento (solo informativo).
  const [eventCount, setEventCount] = useState(0);
  const startedAt = useRef<number | null>(null);
  const firstRef = useRef<InputRef>(null);
  const lastRef = useRef<InputRef>(null);
  const phoneRef = useRef<InputRef>(null);
  const line1Ref = useRef<InputRef>(null);
  const cityRef = useRef<InputRef>(null);
  const zipRef = useRef<InputRef>(null);
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [phone, setPhone] = useState(""); // solo digitos
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState<string>(DEFAULT_STATE);
  const [zip, setZip] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    first?: string;
    last?: string;
    phone?: string;
    line1?: string;
    city?: string;
    zip?: string;
  }>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  // El cronometro del criterio 1 arranca en el primer foco del formulario.
  function markStart() {
    if (startedAt.current === null) startedAt.current = performance.now();
  }

  // La validacion es la propia (no las reglas de antd): mismos mensajes y mismo orden de foco.
  async function onSubmit() {
    if (busy) return;
    const errs: typeof fieldErrors = {};
    if (!first.trim()) errs.first = labels.required;
    if (!last.trim()) errs.last = labels.required;
    if (phone.length !== 10) errs.phone = labels.invalidPhone;
    if (line1.trim().length < 3) errs.line1 = labels.required;
    if (city.trim().length < 2) errs.city = labels.required;
    if (!/^[0-9]{5}$/.test(zip)) errs.zip = labels.invalidZip;
    setFieldErrors(errs);
    setError(null);
    if (Object.keys(errs).length) {
      // Foco en el primer campo con error, en el orden del formulario.
      const order: Array<[keyof typeof errs, React.RefObject<InputRef | null>]> = [
        ["first", firstRef],
        ["last", lastRef],
        ["phone", phoneRef],
        ["line1", line1Ref],
        ["city", cityRef],
        ["zip", zipRef],
      ];
      order.find(([k]) => errs[k])?.[1].current?.focus();
      return;
    }
    setBusy(true);
    const duration = startedAt.current === null ? undefined : Math.round(performance.now() - startedAt.current);
    try {
      const res = await fetch("/api/referrals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: first.trim(),
          last_name: last.trim(),
          phone: `+1${phone}`,
          address_line1: line1.trim(),
          ...(line2.trim() ? { address_line2: line2.trim() } : {}),
          city: city.trim(),
          state,
          zip_code: zip,
          ...(eventName ? { event_name: eventName } : {}),
          ...(duration !== undefined ? { form_duration_ms: duration } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code: string = data?.error?.code ?? "internal_error";
        setError(labels.errors[code] ?? labels.errors.internal_error ?? code);
        setBusy(false);
        return;
      }
      setDone(data.ref_code ?? `R-${String(data.ref_number).padStart(6, "0")}`);
      if (eventName) setEventCount((c) => c + 1);
      setBusy(false);
    } catch {
      setError(labels.errors.internal_error ?? "Error");
      setBusy(false);
    }
  }

  function reset() {
    setFirst("");
    setLast("");
    setPhone("");
    setLine1("");
    setLine2("");
    setCity("");
    setState(DEFAULT_STATE);
    setZip("");
    setFieldErrors({});
    setError(null);
    setDone(null);
    startedAt.current = null;
    // El formulario se vuelve a montar y su primer input recibe el autofocus.
  }

  if (done) {
    return (
      <TarjetaSuave style={{ maxWidth: 520, margin: "0 auto" }}>
        <div role="status">
          <Result
            status="success"
            title={labels.successTitle}
            subTitle={
              <>
                <span style={{ ...TIPO.bodyS, color: TINTA.secundario, display: "block" }}>{labels.successNumber}</span>
                <span style={{ ...TIPO.numericM, fontSize: 36, lineHeight: 1.2, fontWeight: 700, color: TINTA.primario, display: "block", margin: "4px 0 12px" }}>
                  {done}
                </span>
                <span style={{ ...TIPO.bodyM, color: TINTA.secundario }}>{labels.successHint}</span>
              </>
            }
            extra={
              <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
                <Button type="primary" size="large" block onClick={reset} autoFocus style={{ minHeight: 52 }}>
                  {labels.registerAnother}
                </Button>
                {eventName && (
                  <span style={{ ...TIPO.bodyS, color: TINTA.secundario }}>
                    {labels.eventLabel}: {eventName} · {labels.registeredInEvent.replace("{n}", String(eventCount))}
                  </span>
                )}
                {onBack && (
                  <Button size="large" block onClick={onBack} style={{ minHeight: 48 }}>
                    {labels.back}
                  </Button>
                )}
                <Link href="/clinica/referidos" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 500 }}>
                  {labels.viewReferrals}
                </Link>
              </Space>
            }
          />
        </div>
      </TarjetaSuave>
    );
  }

  return (
    <TarjetaSuave style={{ maxWidth: 520, margin: "0 auto" }}>
      <Form layout="vertical" requiredMark={false} onFinish={onSubmit} onFocus={markStart} noValidate size="large">
        <div style={{ marginBottom: 20 }}>
          {onBack && (
            <Button type="link" onClick={onBack} style={{ paddingInline: 0, marginBottom: 4 }}>
              ← {labels.back}
            </Button>
          )}
          <h1 style={{ ...TIPO.headingL, color: TINTA.display, margin: 0 }}>{labels.title}</h1>
          <Typography.Text type="secondary">{labels.hint}</Typography.Text>
          {eventName && (
            <Alert
              type="info"
              showIcon
              style={{ marginTop: 12 }}
              title={`${labels.eventLabel}: ${eventName}`}
              description={eventCount > 0 ? labels.registeredInEvent.replace("{n}", String(eventCount)) : undefined}
            />
          )}
        </div>

        <Form.Item
          label={labels.firstName}
          htmlFor="rf-first-name"
          validateStatus={fieldErrors.first ? "error" : undefined}
          help={fieldErrors.first}
        >
          <Input
            id="rf-first-name"
            ref={firstRef}
            name="first_name"
            value={first}
            onChange={(e) => setFirst(e.target.value)}
            autoFocus
            autoComplete="off"
            autoCapitalize="words"
            maxLength={80}
            enterKeyHint="next"
            aria-invalid={!!fieldErrors.first}
          />
        </Form.Item>

        <Form.Item
          label={labels.lastName}
          htmlFor="rf-last-name"
          validateStatus={fieldErrors.last ? "error" : undefined}
          help={fieldErrors.last}
        >
          <Input
            id="rf-last-name"
            ref={lastRef}
            name="last_name"
            value={last}
            onChange={(e) => setLast(e.target.value)}
            autoComplete="off"
            autoCapitalize="words"
            maxLength={80}
            enterKeyHint="next"
            aria-invalid={!!fieldErrors.last}
          />
        </Form.Item>

        <Form.Item
          label={labels.phone}
          htmlFor="rf-phone"
          validateStatus={fieldErrors.phone ? "error" : undefined}
          help={<span id="phone-hint">{fieldErrors.phone ?? labels.phoneHint}</span>}
        >
          <Space.Compact block>
            <Space.Addon status={fieldErrors.phone ? "error" : undefined}>+1</Space.Addon>
            <Input
              id="rf-phone"
              ref={phoneRef}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              value={maskPhone(phone)}
              onChange={(e) => setPhone(nationalDigits(e.target.value))}
              placeholder="(305) 555-0100"
              enterKeyHint="next"
              status={fieldErrors.phone ? "error" : undefined}
              aria-invalid={!!fieldErrors.phone}
              aria-describedby="phone-hint"
            />
          </Space.Compact>
        </Form.Item>

        <Form.Item
          label={labels.addressLine1}
          htmlFor="rf-line1"
          validateStatus={fieldErrors.line1 ? "error" : undefined}
          help={fieldErrors.line1}
        >
          <Input
            id="rf-line1"
            ref={line1Ref}
            name="address_line1"
            value={line1}
            onChange={(e) => setLine1(e.target.value)}
            placeholder={labels.addressLine1Placeholder}
            autoComplete="off"
            maxLength={200}
            enterKeyHint="next"
            aria-invalid={!!fieldErrors.line1}
          />
        </Form.Item>

        <Form.Item label={labels.addressLine2} htmlFor="rf-line2">
          <Input
            id="rf-line2"
            name="address_line2"
            value={line2}
            onChange={(e) => setLine2(e.target.value)}
            autoComplete="off"
            maxLength={80}
            enterKeyHint="next"
          />
        </Form.Item>

        <Form.Item
          label={labels.city}
          htmlFor="rf-city"
          validateStatus={fieldErrors.city ? "error" : undefined}
          help={fieldErrors.city}
        >
          <Input
            id="rf-city"
            ref={cityRef}
            name="city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            autoComplete="off"
            autoCapitalize="words"
            maxLength={80}
            enterKeyHint="next"
            aria-invalid={!!fieldErrors.city}
          />
        </Form.Item>

        <Row gutter={12}>
          <Col span={10}>
            <Form.Item label={labels.state} htmlFor="rf-state">
              <Select
                id="rf-state"
                value={state}
                onChange={(v: string) => setState(v)}
                showSearch={{ optionFilterProp: "label" }}
                options={US_STATES.map((s) => ({ value: s, label: s }))}
              />
            </Form.Item>
          </Col>
          <Col span={14}>
            <Form.Item
              label={labels.zip}
              htmlFor="rf-zip"
              validateStatus={fieldErrors.zip ? "error" : undefined}
              help={fieldErrors.zip}
            >
              <Input
                id="rf-zip"
                ref={zipRef}
                name="zip_code"
                value={zip}
                onChange={(e) => setZip(e.target.value.replace(/\D/g, "").slice(0, 5))}
                inputMode="numeric"
                autoComplete="off"
                maxLength={5}
                enterKeyHint="done"
                aria-invalid={!!fieldErrors.zip}
              />
            </Form.Item>
          </Col>
        </Row>


        {error && <Alert type="error" showIcon title={error} role="alert" style={{ marginBottom: 16 }} />}

        <Button type="primary" htmlType="submit" size="large" block loading={busy} style={{ minHeight: 52 }}>
          {busy ? labels.submitting : labels.submit}
        </Button>

        <Alert type="warning" showIcon title={labels.note} style={{ marginTop: 16 }} />
      </Form>
    </TarjetaSuave>
  );
}
