"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import { Alert, App, Button, Card, DatePicker, Flex, Form, Input, Segmented, Select } from "antd";
import { Check, PhoneOff } from "lucide-react";
import { AREA_TACTIL, Ico, TINTA, TIPO } from "@arc2-0/claro-one-kit";
import type { Dictionary } from "@/i18n/t";
import type { ReasonOption } from "../../types";

interface Props {
  referralId: string;
  version: number;
  /** Intentos ya guardados: el siguiente es attempts + 1. */
  attempts: number;
  reasons: ReasonOption[];
  text: { w: Dictionary["producer"]["work"]; errors: Record<string, string> };
}

type Outcome = "inscrito" | "no_inscrito";

// Registrar contacto (Contactado / Sin contacto) y cerrar (Inscrito / No inscrito). Todo va a la API REST;
// la base y el service vuelven a validar (motivo obligatorio, fechas, MBI).
export function ReferralWork({ referralId, version, attempts, reasons, text }: Props) {
  const router = useRouter();
  const { modal, message } = App.useApp();
  const uid = useId();
  const w = text.w;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [outcome, setOutcome] = useState<Outcome>("inscrito");
  const [plan, setPlan] = useState("");
  const [enrollment, setEnrollment] = useState("");
  const [effective, setEffective] = useState("");
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  // Resultado elegido del intento: no se guarda hasta pulsar "Guardar intento".
  const [result, setResult] = useState<"contactado" | "sin_contacto" | null>(null);
  const [resultErr, setResultErr] = useState<string | null>(null);

  const selected = reasons.find((r) => r.code === reason);

  async function post(path: string, body: unknown, success: string) {
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const res = await fetch(`/api/referrals/${referralId}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code: string = data?.error?.code ?? "internal_error";
        setError(text.errors[code] ?? text.errors.internal_error ?? code);
        setBusy(false);
        return;
      }
      message.success({ content: success, duration: 6 });
      setOk(success);
      setNote("");
      setResult(null);
      setBusy(false);
      router.refresh();
    } catch {
      setError(text.errors.internal_error ?? "Error");
      setBusy(false);
    }
  }

  function saveAttempt() {
    if (busy) return;
    if (!result) {
      setResultErr(w.attempt_result_missing);
      return;
    }
    void post(
      "attempts",
      { outcome: result, expected_version: version, ...(note.trim() ? { note: note.trim() } : {}) },
      w.contact_saved.replace("{n}", String(attempts + 1)),
    );
  }

  // Lo llama el onFinish del Form de antd (que ya evita el envio nativo del formulario).
  function close() {
    if (busy) return;
    const errs: Record<string, string> = {};
    if (outcome === "inscrito") {
      if (!plan.trim()) errs.plan = w.required;
      if (!enrollment) errs.enrollment = w.required;
      if (!effective) errs.effective = w.required;
      if (enrollment && effective && effective < enrollment) errs.effective = w.effective_before_enrollment;
    } else {
      if (!reason) errs.reason = w.reason_missing;
      else if (selected?.requires_detail && !detail.trim()) errs.detail = w.required;
    }
    setFieldErr(errs);
    if (Object.keys(errs).length) return;
    const body =
      outcome === "inscrito"
        ? {
            outcome,
            plan_name: plan.trim(),
            enrollment_date: enrollment,
            effective_date: effective,
            expected_version: version,
          }
        : {
            outcome,
            reason_code: reason,
            ...(detail.trim() ? { reason_detail: detail.trim() } : {}),
            expected_version: version,
          };
    // El cierre es definitivo: se confirma mostrando exactamente lo que se va a guardar.
    const summary =
      outcome === "inscrito"
        ? [
            [w.plan, plan.trim()],
            [w.enrollment_date, enrollment],
            [w.effective_date, effective],
          ]
        : [
            [w.reason, selected?.label ?? reason],
            ...(detail.trim() ? [[w.reason_detail, detail.trim()]] : []),
          ];
    modal.confirm({
      title: outcome === "inscrito" ? w.confirm_enrolled_title : w.confirm_not_enrolled_title,
      content: (
        <div>
          <dl style={{ margin: "8px 0" }}>
            {summary.map(([k, v]) => (
              <div key={k} style={{ display: "flex", gap: 8 }}>
                <dt style={{ fontWeight: 600 }}>{k}:</dt>
                <dd style={{ margin: 0 }}>{v}</dd>
              </div>
            ))}
          </dl>
          <p style={{ margin: 0 }}>{w.final_warning}</p>
        </div>
      ),
      okText: w.confirm_ok,
      cancelText: w.confirm_back,
      onOk: () => post("close", body, w.closed_ok),
    });
  }

  // El error de cada campo se muestra en su Form.Item (la validacion sigue siendo la de close()).
  const status = (k: string) => (fieldErr[k] ? ("error" as const) : undefined);
  const help = (k: string) => fieldErr[k] || undefined;
  const ymd = (v: string) => (v ? dayjs(v) : null);
  const control = { ...AREA_TACTIL, width: "100%" };
  const heading = { ...TIPO.headingS, color: TINTA.primario, margin: 0 };

  return (
    <Flex vertical gap={16}>
      <Card
        size="small"
        title={<h2 style={heading}>{w.contact_title}</h2>}
        extra={<span style={{ ...TIPO.bodyS, color: TINTA.secundario }}>{w.attempt_count.replace("{n}", String(attempts))}</span>}
      >
        <Form layout="vertical" requiredMark={false} onFinish={saveAttempt} noValidate>
          <Form.Item label={w.attempt_result} validateStatus={resultErr ? "error" : undefined} help={resultErr ?? undefined}>
            {/* Los dos resultados valen lo mismo: mismo peso visual, ninguno es "el correcto". */}
            <Flex gap={8}>
              {(
                [
                  ["contactado", Check, w.contacted],
                  ["sin_contacto", PhoneOff, w.no_contact],
                ] as const
              ).map(([value, icon, label]) => (
                <Button
                  key={value}
                  size="large"
                  icon={<Ico de={icon} />}
                  type={result === value ? "primary" : "default"}
                  ghost={result === value}
                  aria-pressed={result === value}
                  style={{ ...AREA_TACTIL, flex: "1 1 0" }}
                  disabled={busy}
                  onClick={() => {
                    setResult(value);
                    setResultErr(null);
                  }}
                >
                  {label}
                </Button>
              ))}
            </Flex>
          </Form.Item>
          <Form.Item label={w.note_label} htmlFor={`${uid}-note`} extra={w.note_hint}>
            <Input.TextArea
              id={`${uid}-note`}
              value={note}
              maxLength={500}
              autoSize={{ minRows: 2, maxRows: 5 }}
              placeholder={w.note_placeholder}
              onChange={(e) => setNote(e.target.value)}
              disabled={busy}
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" size="large" block loading={busy} style={AREA_TACTIL}>
            {busy ? w.saving : w.save_attempt}
          </Button>
        </Form>
      </Card>

      <Card size="small" title={<h2 style={heading}>{w.close_title}</h2>}>
        <Form layout="vertical" requiredMark={false} onFinish={close} noValidate>
          <Form.Item>
            <Segmented<Outcome>
              block
              size="large"
              aria-label={w.close_title}
              value={outcome}
              disabled={busy}
              onChange={(v) => {
                setOutcome(v);
                setFieldErr({});
              }}
              options={[
                { value: "inscrito", label: w.outcome_enrolled },
                { value: "no_inscrito", label: w.outcome_not_enrolled },
              ]}
            />
          </Form.Item>

          {outcome === "inscrito" ? (
            <>
              <Form.Item label={w.plan} htmlFor={`${uid}-plan`} validateStatus={status("plan")} help={help("plan")}>
                <Input
                  id={`${uid}-plan`}
                  size="large"
                  value={plan}
                  maxLength={200}
                  onChange={(e) => setPlan(e.target.value)}
                  disabled={busy}
                  autoComplete="off"
                />
              </Form.Item>
              <Flex gap={12} wrap>
                <Form.Item
                  label={w.enrollment_date}
                  htmlFor={`${uid}-enr`}
                  validateStatus={status("enrollment")}
                  help={help("enrollment")}
                  style={{ flex: "1 1 220px" }}
                >
                  <DatePicker
                    id={`${uid}-enr`}
                    size="large"
                    style={control}
                    format="YYYY-MM-DD"
                    inputReadOnly
                    placeholder=""
                    value={ymd(enrollment)}
                    onChange={(d) => setEnrollment(d ? d.format("YYYY-MM-DD") : "")}
                    disabled={busy}
                  />
                </Form.Item>
                <Form.Item
                  label={w.effective_date}
                  htmlFor={`${uid}-eff`}
                  validateStatus={status("effective")}
                  help={help("effective")}
                  style={{ flex: "1 1 220px" }}
                >
                  <DatePicker
                    id={`${uid}-eff`}
                    size="large"
                    style={control}
                    format="YYYY-MM-DD"
                    inputReadOnly
                    placeholder=""
                    value={ymd(effective)}
                    // Igual que el min del input date anterior: no se ofrecen fechas antes de la inscripcion.
                    disabledDate={(d) => Boolean(enrollment) && d.format("YYYY-MM-DD") < enrollment}
                    onChange={(d) => setEffective(d ? d.format("YYYY-MM-DD") : "")}
                    disabled={busy}
                  />
                </Form.Item>
              </Flex>
            </>
          ) : (
            <>
              <Form.Item label={w.reason} htmlFor={`${uid}-reason`} validateStatus={status("reason")} help={help("reason")}>
                <Select
                  id={`${uid}-reason`}
                  size="large"
                  style={control}
                  placeholder={w.reason_placeholder}
                  value={reason || undefined}
                  onChange={(v: string) => setReason(v)}
                  disabled={busy}
                  options={reasons.map((r) => ({ value: r.code, label: r.label }))}
                />
              </Form.Item>
              <Form.Item
                label={w.reason_detail}
                htmlFor={`${uid}-detail`}
                validateStatus={status("detail")}
                help={help("detail")}
                extra={selected?.requires_detail ? w.reason_detail_hint : undefined}
              >
                <Input
                  id={`${uid}-detail`}
                  size="large"
                  value={detail}
                  maxLength={500}
                  onChange={(e) => setDetail(e.target.value)}
                  disabled={busy}
                  autoComplete="off"
                />
              </Form.Item>
            </>
          )}

          <p style={{ ...TIPO.bodyS, color: TINTA.tenue, margin: "0 0 12px" }}>{w.final_warning}</p>
          <Button type="primary" htmlType="submit" size="large" block loading={busy} style={AREA_TACTIL}>
            {busy ? w.saving : outcome === "inscrito" ? w.save_enrolled : w.save_not_enrolled}
          </Button>
        </Form>
      </Card>

      {error && <Alert type="warning" showIcon title={error} />}
      {ok && <Alert type="success" showIcon role="status" title={ok} />}
    </Flex>
  );
}
