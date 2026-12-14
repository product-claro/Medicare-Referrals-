import { requirePageSession } from "@/lib/auth/guard";
import { i18nFor } from "@/i18n/server";
import { ReferralForm } from "./referral-form";
import { EventUpload } from "./event-upload";

export const dynamic = "force-dynamic";

// Criterio UI 1: registrar un paciente en menos de 1 minuto desde el telefono: nombre, telefono y direccion.
export default async function ClinicaHome() {
  const s = await requirePageSession(["clinica"]);
  const { d } = await i18nFor(s.locale);
  const f = d.clinic.form;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ maxWidth: 520, width: "100%", margin: "0 auto", display: "flex", justifyContent: "flex-end" }}>
        <EventUpload texts={d.clinic.event} errors={d.errors as Record<string, string>} />
      </div>
      <ReferralForm
      labels={{
        title: f.title,
        hint: f.hint,
        firstName: f.first_name,
        lastName: f.last_name,
        phone: f.phone,
        phoneHint: f.phone_hint,
        addressLine1: f.address_line1,
        addressLine1Placeholder: f.address_line1_placeholder,
        addressLine2: f.address_line2,
        city: f.city,
        state: f.state,
        zip: f.zip,
        invalidZip: f.invalid_zip,
        note: f.no_medicare_note,
        submit: f.submit,
        submitting: f.submitting,
        successTitle: f.success_title,
        successNumber: f.success_number,
        successHint: f.success_hint,
        registerAnother: f.register_another,
        viewReferrals: f.view_referrals,
        required: f.required,
        invalidPhone: f.invalid_phone,
        eventName: f.event_name,
        eventNameHint: f.event_name_hint,
        errors: d.errors as Record<string, string>,
      }}
    />
    </div>
  );
}
