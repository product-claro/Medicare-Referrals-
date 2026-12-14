// Envio de correo con Resend (https://resend.com) por su API HTTP, sin dependencias.
// Configuracion: RESEND_API_KEY y EMAIL_FROM (p. ej. "Medicare Channel Development <no-reply@claroinsurance.com>").
// Sin configurar, no se envia nada: en desarrollo el correo se escribe en la consola del servidor para
// poder probar los enlaces, y quien llama sigue con su alternativa (p. ej. la contrasena temporal en pantalla).
//
// Plan gratis de Resend sin dominio verificado: solo entrega a la direccion de la cuenta de Resend; a
// cualquier otra responde error y quien llama cae a su alternativa. Ningun correo lleva datos del paciente.

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export type SendResult = { sent: true; id?: string } | { sent: false; reason: "disabled" | "error"; error?: string };

export function emailEnabled(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

const TIMEOUT_MS = 10_000;

export async function sendEmail(msg: EmailMessage): Promise<SendResult> {
  if (!emailEnabled()) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[email:no-enviado] Para: ${msg.to}\nAsunto: ${msg.subject}\n${msg.text}`);
    }
    return { sent: false, reason: "disabled" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
    if (!res.ok) {
      const error = `${res.status} ${data.name ?? ""} ${data.message ?? ""}`.trim().slice(0, 300);
      console.error(`[email] Resend rechazo el envio: ${error}`);
      return { sent: false, reason: "error", error };
    }
    return { sent: true, id: data.id };
  } catch (e) {
    const error = (e instanceof Error ? e.message : String(e)).slice(0, 300);
    console.error(`[email] Fallo el envio: ${error}`);
    return { sent: false, reason: "error", error };
  }
}
