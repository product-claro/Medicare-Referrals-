import { requirePageSession } from "@/lib/auth/guard";
import { i18nFor } from "@/i18n/server";
import { ClinicRegister } from "./clinic-register";

export const dynamic = "force-dynamic";

// Registrar: elegir paciente individual o pacientes de un evento (Excel o manual). Criterio UI 1: un paciente
// individual se registra en menos de 1 minuto desde el telefono.
export default async function ClinicaHome() {
  const s = await requirePageSession(["clinica"]);
  const { d } = await i18nFor(s.locale);
  const f = d.clinic.form;
  return (
    <ClinicRegister
      r={d.clinic.register}
      ev={d.clinic.event}
      errors={d.errors as Record<string, string>}
      form={{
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
        errors: d.errors as Record<string, string>,
      }}
    />
  );
}
