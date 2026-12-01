import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleError } from "@/lib/errors";
import { json } from "@/lib/http";
import { emailEnabled } from "@/lib/email/send";
import { sendPendingReferralEmails } from "@/lib/email/referral-notices";

export const dynamic = "force-dynamic";

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Reintento de los correos de aviso al productor ("Tienes un nuevo referido asignado"), sin datos del
// paciente. El envio normal ocurre al asignar; esto recoge los que fallaron. GET para Vercel Cron
// (manda Authorization: Bearer CRON_SECRET) y POST para llamarlo a mano.
async function run(req: Request) {
  try {
    if (!authorized(req)) return NextResponse.json({ error: { code: "unauthorized" } }, { status: 401 });
    const result = await sendPendingReferralEmails({ limit: 100 });
    const pending = await prisma.notification.count({ where: { emailSentAt: null } });
    return json({ email_configured: emailEnabled(), ...result, pending });
  } catch (e) {
    return handleError(e);
  }
}

export const GET = run;
export const POST = run;
