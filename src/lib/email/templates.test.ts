import { describe, expect, it } from "vitest";
import { inviteEmail, referralNoticeEmail, resetEmail } from "./templates";
import { emailEnabled, sendEmail } from "./send";

describe("plantillas de correo", () => {
  it("la invitacion lleva el enlace, el rol traducido y escapa el nombre en el HTML", () => {
    const m = inviteEmail("a@b.com", "es", { name: "Ana <b>", role: "clinica", link: "https://app/activar?token=abc", hours: 72 });
    expect(m.subject).toContain("acceso");
    expect(m.text).toContain("https://app/activar?token=abc");
    expect(m.text).toContain("clínica");
    expect(m.html).toContain("Ana &lt;b&gt;");
    expect(m.html).not.toContain("Ana <b>");
  });

  it("restablecer en ingles menciona el vencimiento", () => {
    const m = resetEmail("a@b.com", "en", { name: "Bo", link: "https://x", hours: 2 });
    expect(m.text).toContain("2 hours");
  });

  it("el aviso de referido solo lleva el codigo y el enlace, nunca datos del paciente", () => {
    const m = referralNoticeEmail("p@b.com", "es", { kind: "referral_assigned", refCode: "R-000042", link: "https://app/productor/referidos/1" });
    expect(m.subject).toBe("Nuevo referido asignado: R-000042");
    expect(m.text).toContain("https://app/productor/referidos/1");
    const un = referralNoticeEmail("p@b.com", "es", { kind: "referral_unassigned", refCode: "R-000042", link: "https://app/productor" });
    expect(un.subject).toContain("reasignado");
  });
});

describe("envio sin configurar", () => {
  it("no envia nada si falta RESEND_API_KEY", async () => {
    const prev = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;
    expect(emailEnabled()).toBe(false);
    const r = await sendEmail({ to: "a@b.com", subject: "s", html: "h", text: "t" });
    expect(r).toEqual({ sent: false, reason: "disabled" });
    if (prev !== undefined) process.env.RESEND_API_KEY = prev;
  });
});
