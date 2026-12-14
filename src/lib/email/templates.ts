import type { EmailMessage } from "./send";

// Plantillas de correo en es/en. Texto plano + HTML simple con estilos en linea (los clientes de correo
// ignoran <style>). Nunca llevan datos del paciente: solo el codigo del referido y un enlace a la app.

type Locale = "es" | "en";

const ROLE_LABEL: Record<Locale, Record<string, string>> = {
  es: { clinica: "clínica", maestro: "maestro", productor: "productor" },
  en: { clinica: "clinic", maestro: "master", productor: "producer" },
};

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function layout(opts: { title: string; paragraphs: string[]; button?: { label: string; href: string }; footer: string }) {
  const p = opts.paragraphs
    .map((t) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#1f2937">${escapeHtml(t)}</p>`)
    .join("");
  const button = opts.button
    ? `<p style="margin:24px 0"><a href="${escapeHtml(opts.button.href)}" style="display:inline-block;background:#1677ff;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:8px;font-size:15px">${escapeHtml(opts.button.label)}</a></p>
<p style="margin:0 0 16px;font-size:13px;color:#6b7280;word-break:break-all">${escapeHtml(opts.button.href)}</p>`
    : "";
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f5f7fa;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;padding:32px">
<tr><td>
<p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#1677ff;letter-spacing:.02em">CLARO INSURANCE · Medicare Channel Development</p>
<h1 style="margin:0 0 20px;font-size:20px;color:#111827">${escapeHtml(opts.title)}</h1>
${p}${button}
<p style="margin:24px 0 0;font-size:12px;color:#9ca3af">${escapeHtml(opts.footer)}</p>
</td></tr></table></td></tr></table></body></html>`;
}

function textOf(opts: { title: string; paragraphs: string[]; link?: string; footer: string }) {
  return [opts.title, "", ...opts.paragraphs, ...(opts.link ? ["", opts.link] : []), "", opts.footer].join("\n");
}

export function inviteEmail(to: string, locale: Locale, v: { name: string; role: string; link: string; hours: number }): EmailMessage {
  const role = ROLE_LABEL[locale][v.role] ?? v.role;
  const c =
    locale === "en"
      ? {
          subject: "You have access to Medicare Channel Development",
          title: `Hi ${v.name}, you have access to Medicare Channel Development`,
          paragraphs: [
            `Claro Insurance created your ${role} account. Use the button below to create your password and sign in with this email.`,
            `The link works once and expires in ${v.hours} hours.`,
          ],
          button: "Create my password",
          footer: "If you were not expecting this email, you can ignore it.",
        }
      : {
          subject: "Ya tienes acceso a Medicare Channel Development",
          title: `Hola ${v.name}, ya tienes acceso a Medicare Channel Development`,
          paragraphs: [
            `Claro Insurance creó tu usuario de ${role}. Con el botón de abajo creas tu contraseña y luego entras con este correo.`,
            `El enlace sirve una sola vez y vence en ${v.hours} horas.`,
          ],
          button: "Crear mi contraseña",
          footer: "Si no esperabas este correo, puedes ignorarlo.",
        };
  return {
    to,
    subject: c.subject,
    html: layout({ title: c.title, paragraphs: c.paragraphs, button: { label: c.button, href: v.link }, footer: c.footer }),
    text: textOf({ title: c.title, paragraphs: c.paragraphs, link: v.link, footer: c.footer }),
  };
}

export function resetEmail(to: string, locale: Locale, v: { name: string; link: string; hours: number }): EmailMessage {
  const c =
    locale === "en"
      ? {
          subject: "Reset your Medicare Channel Development password",
          title: `Hi ${v.name}, reset your password`,
          paragraphs: [
            "An administrator asked to reset your password. Use the button below to choose a new one.",
            `The link works once and expires in ${v.hours} hours. Your current password keeps working until you change it.`,
          ],
          button: "Choose a new password",
          footer: "If you did not expect this, contact your administrator.",
        }
      : {
          subject: "Restablece tu contraseña de Medicare Channel Development",
          title: `Hola ${v.name}, restablece tu contraseña`,
          paragraphs: [
            "Un administrador pidió restablecer tu contraseña. Con el botón de abajo eliges una nueva.",
            `El enlace sirve una sola vez y vence en ${v.hours} horas. Tu contraseña actual sigue funcionando hasta que la cambies.`,
          ],
          button: "Elegir contraseña nueva",
          footer: "Si no esperabas este correo, avísale a tu administrador.",
        };
  return {
    to,
    subject: c.subject,
    html: layout({ title: c.title, paragraphs: c.paragraphs, button: { label: c.button, href: v.link }, footer: c.footer }),
    text: textOf({ title: c.title, paragraphs: c.paragraphs, link: v.link, footer: c.footer }),
  };
}

export function referralNoticeEmail(
  to: string,
  locale: Locale,
  v: { kind: "referral_assigned" | "referral_unassigned"; refCode: string; link: string },
): EmailMessage {
  const assigned = v.kind === "referral_assigned";
  const c =
    locale === "en"
      ? {
          subject: assigned ? `New referral assigned: ${v.refCode}` : `Referral ${v.refCode} was reassigned`,
          title: assigned ? "You have a new referral" : "A referral was reassigned",
          paragraphs: [
            assigned
              ? `Referral ${v.refCode} was assigned to you. Sign in to see the details and contact the patient.`
              : `Referral ${v.refCode} was reassigned to another producer and no longer appears in your list.`,
          ],
          button: "Open Medicare Channel Development",
          footer: "This email never includes patient data.",
        }
      : {
          subject: assigned ? `Nuevo referido asignado: ${v.refCode}` : `El referido ${v.refCode} fue reasignado`,
          title: assigned ? "Tienes un nuevo referido" : "Un referido fue reasignado",
          paragraphs: [
            assigned
              ? `Te asignaron el referido ${v.refCode}. Entra a la plataforma para ver los datos y contactar al paciente.`
              : `El referido ${v.refCode} se reasignó a otro productor y ya no aparece en tu lista.`,
          ],
          button: "Abrir Medicare Channel Development",
          footer: "Este correo nunca incluye datos del paciente.",
        };
  return {
    to,
    subject: c.subject,
    html: layout({ title: c.title, paragraphs: c.paragraphs, button: { label: c.button, href: v.link }, footer: c.footer }),
    text: textOf({ title: c.title, paragraphs: c.paragraphs, link: v.link, footer: c.footer }),
  };
}
