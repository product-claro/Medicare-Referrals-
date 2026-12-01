import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ApiError, handleError } from "@/lib/errors";
import {
  ROLE_HOME,
  SESSION_COOKIE,
  sessionCookieOptions,
  sessionTtlSeconds,
  signSession,
  verifySessionToken,
} from "@/lib/auth/session";
import { clientIp } from "@/lib/auth/request";
import { devRoleSwitcherEnabled } from "@/lib/dev/role-switcher";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ userId: z.string().uuid() }).strict();

// Solo desarrollo: abre sesion como el usuario elegido, sin contrasena. 404 si esta desactivado.
export async function POST(req: Request) {
  if (!devRoleSwitcherEnabled()) return new NextResponse(null, { status: 404 });
  try {
    const raw: unknown = await req.json().catch(() => {
      throw new ApiError(400, "validation_error");
    });
    const { userId } = bodySchema.parse(raw);

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.active) throw new ApiError(404, "not_found");

    const ip = clientIp(req);
    const now = new Date();
    const ttl = sessionTtlSeconds(user.role);
    const expiresAt = new Date(now.getTime() + ttl * 1000);
    const previous = await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);

    const session = await prisma.$transaction(async (tx) => {
      if (previous) {
        await tx.session.updateMany({
          where: { id: previous.sid, revokedAt: null },
          data: { revokedAt: now },
        });
      }
      const s = await tx.session.create({
        data: { userId: user.id, expiresAt, userAgent: "dev-role-switcher", ip },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: user.id,
          action: "login.dev_switch",
          entityType: "session",
          entityId: s.id,
          ip,
        },
      });
      return s;
    });

    const token = await signSession({
      sid: session.id,
      uid: user.id,
      role: user.role,
      ...(user.clinicId ? { cid: user.clinicId } : {}),
      ...(user.producerId ? { pid: user.producerId } : {}),
      exp: Math.floor(expiresAt.getTime() / 1000),
    });

    const res = NextResponse.json({
      home: user.mustChangePassword ? "/cambiar-clave" : ROLE_HOME[user.role],
    });
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(ttl));
    return res;
  } catch (e) {
    return handleError(e);
  }
}
