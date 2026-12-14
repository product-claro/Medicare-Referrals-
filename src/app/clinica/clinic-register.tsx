"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Form, Input } from "antd";
import { ArrowLeft, CalendarDays, FileSpreadsheet, PenLine, UserPlus } from "lucide-react";
import { Ico, TINTA, TIPO, TarjetaSuave } from "@arc2-0/claro-one-kit";
import { BulkUploadModal, type BulkTexts } from "@/components/admin/bulk-upload-modal";
import { fill } from "@/components/admin/admin-actions";
import type { Dictionary } from "@/i18n/t";
import { ReferralForm } from "./referral-form";

type Step = "choose" | "single" | "event-name" | "event-method" | "event-manual";
type FormLabels = Parameters<typeof ReferralForm>[0]["labels"];

interface ImportRow {
  row: number;
  status: "created" | "error";
  ref_code?: string;
  name?: string;
  error_code?: string;
  error_fields?: Record<string, string>;
}

// Registrar: primero se elige que se registra. "Paciente" abre el formulario individual. "Pacientes de un
// evento" pide el nombre del evento y luego como cargarlos: Excel (carga masiva) o manual (el mismo
// formulario, con el evento fijo, uno tras otro).
export function ClinicRegister({
  r,
  ev,
  form,
  errors,
}: {
  r: Dictionary["clinic"]["register"];
  ev: Dictionary["clinic"]["event"];
  form: Omit<FormLabels, "title" | "hint" | "eventLabel" | "back" | "registeredInEvent">;
  errors: Record<string, string>;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("choose");
  const [eventInput, setEventInput] = useState("");
  const [eventName, setEventName] = useState("");
  const [eventErr, setEventErr] = useState<string | null>(null);
  const [excelOpen, setExcelOpen] = useState(false);
  const errorText = (code?: string) => (code ? (errors[code] ?? errors.internal_error ?? code) : (errors.internal_error ?? "Error"));
  const common = { eventLabel: r.event_label, back: r.back, registeredInEvent: r.registered_in_event };
  const box = { maxWidth: 560, width: "100%", margin: "0 auto" } as const;

  const option = (icon: typeof UserPlus, title: string, hint: string, onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: "grid",
        gridTemplateColumns: "44px minmax(0,1fr)",
        gap: 14,
        alignItems: "start",
        textAlign: "left",
        width: "100%",
        padding: 18,
        border: "1px solid #D9DEF0",
        borderRadius: 12,
        background: "#fff",
        cursor: "pointer",
        minHeight: 88,
      }}
    >
      <span style={{ width: 44, height: 44, borderRadius: 10, background: "#EAEEFF", color: "#1E3FCC", display: "grid", placeItems: "center" }}>
        <Ico de={icon} />
      </span>
      <span>
        <span style={{ ...TIPO.headingS, color: TINTA.primario, display: "block" }}>{title}</span>
        <span style={{ ...TIPO.bodyM, color: TINTA.secundario, display: "block", marginTop: 2 }}>{hint}</span>
      </span>
    </button>
  );

  const backLink = (to: Step) => (
    <Button type="link" icon={<Ico de={ArrowLeft} />} onClick={() => setStep(to)} style={{ paddingInline: 0, alignSelf: "flex-start" }}>
      {r.back}
    </Button>
  );

  if (step === "single") {
    return <ReferralForm labels={{ ...form, ...common, title: r.single_title, hint: r.single_hint }} onBack={() => setStep("choose")} />;
  }

  if (step === "event-manual") {
    return (
      <ReferralForm
        key={eventName}
        labels={{ ...form, ...common, title: r.manual_form_title, hint: r.manual_hint }}
        eventName={eventName}
        onBack={() => setStep("event-method")}
      />
    );
  }

  if (step === "event-name") {
    const next = () => {
      const v = eventInput.trim();
      if (v.length < 2) {
        setEventErr(r.event_name_required);
        return;
      }
      setEventName(v);
      setStep("event-method");
    };
    return (
      <TarjetaSuave style={box}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {backLink("choose")}
          <h1 style={{ ...TIPO.headingL, color: TINTA.display, margin: 0 }}>{r.event_name_title}</h1>
          <p style={{ ...TIPO.bodyM, color: TINTA.secundario, margin: 0 }}>{r.event_name_hint}</p>
          <Form layout="vertical" requiredMark={false} onFinish={next} size="large" style={{ marginTop: 8 }}>
            <Form.Item label={r.event_name_label} htmlFor="rf-event-name" validateStatus={eventErr ? "error" : undefined} help={eventErr ?? undefined}>
              <Input
                id="rf-event-name"
                autoFocus
                value={eventInput}
                maxLength={120}
                placeholder={r.event_name_placeholder}
                onChange={(e) => {
                  setEventInput(e.target.value);
                  setEventErr(null);
                }}
              />
            </Form.Item>
            <Button type="primary" htmlType="submit" size="large" block style={{ minHeight: 52 }}>
              {r.continue}
            </Button>
          </Form>
        </div>
      </TarjetaSuave>
    );
  }

  if (step === "event-method") {
    return (
      <div style={{ ...box, display: "flex", flexDirection: "column", gap: 12 }}>
        {backLink("choose")}
        <h1 style={{ ...TIPO.headingL, color: TINTA.display, margin: 0 }}>{r.method_title}</h1>
        <Alert
          type="info"
          showIcon
          title={`${r.event_label}: ${eventName}`}
          action={
            <Button size="small" type="link" onClick={() => setStep("event-name")}>
              {r.change_event}
            </Button>
          }
        />
        {option(FileSpreadsheet, r.excel_title, r.excel_hint, () => setExcelOpen(true))}
        {option(PenLine, r.manual_title, r.manual_hint, () => setStep("event-manual"))}
        <BulkUploadModal<ImportRow>
          open={excelOpen}
          texts={{ ...(ev as unknown as BulkTexts), title: `${ev.title}: ${eventName}` }}
          templateHref="/api/referrals/template"
          uploadUrl="/api/referrals/bulk"
          extraField={{ name: "event_name", label: ev.event_label, requiredText: ev.event_required, fixedValue: eventName }}
          errorText={errorText}
          detail={(row) =>
            row.status === "created"
              ? fill(ev.created_note, { ref_code: row.ref_code ?? "", name: row.name ?? "" })
              : row.error_fields && row.error_code !== "mbi_not_allowed"
                ? fill(ev.fields_note, { fields: Object.keys(row.error_fields).join(", ") })
                : errorText(row.error_code)
          }
          onClose={(changed) => {
            setExcelOpen(false);
            if (changed) router.refresh();
          }}
        />
      </div>
    );
  }

  // Elegir que se registra.
  return (
    <div style={{ ...box, display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        <h1 style={{ ...TIPO.headingL, color: TINTA.display, margin: 0 }}>{r.choose_title}</h1>
        <p style={{ ...TIPO.bodyM, color: TINTA.secundario, margin: "4px 0 0" }}>{r.choose_hint}</p>
      </div>
      {option(UserPlus, r.single_title, r.single_hint, () => setStep("single"))}
      {option(CalendarDays, r.event_title, r.event_hint, () => {
        setEventErr(null);
        setStep(eventName ? "event-method" : "event-name");
      })}
    </div>
  );
}
