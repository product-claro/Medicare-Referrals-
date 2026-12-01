import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, handleError } from "@/lib/errors";
import { readJson } from "@/lib/http";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { clientIp } from "@/lib/auth/request";
import { setPasswordWithToken } from "@/lib/auth/user-tokens";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ token: z.string().min(1).max(200), new_password: z.string().max(200) }).strict();

// Publico: fija la contrasena con el enlace del correo (invitacion o restablecimiento). No abre sesion:
// la persona entra luego por /login con su correo y la contrasena nueva.
export async function POST(req: Request) {
  try {
    const body = bodySchema.parse(await readJson(req));
    if (body.new_password.length < MIN_PASSWORD_LENGTH) {
      throw new ApiError(400, "password_too_short", { new_password: "password_too_short" });
    }
    await setPasswordWithToken(body.token, body.new_password, clientIp(req));
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return handleError(e);
  }
}
