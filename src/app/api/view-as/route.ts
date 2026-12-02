import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ApiError, handleError } from "@/lib/errors";
import { readJson } from "@/lib/http";
import { applyViewAs, requireSession } from "@/lib/auth/guard";
import { sessionCookieOptions } from "@/lib/auth/session";
import { VIEW_AS_COOKIE, VIEW_AS_TTL_SECONDS, encodeViewAs } from "@/lib/auth/view-as";
import { ROLE_HOME } from "@/lib/auth/session";
import { clientIp } from "@/lib/auth/request";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ kind: z.enum(["clinica", "productor"]), id: z.string().uuid() }).strict();

// "Ver como": solo el administrador maestro. Empieza (o cambia) a mirar una clinica o un productor.
export async function POST(req: Request) {
  try {
    const s = await requireSession();
    // Con "ver como" activo la sesion efectiva ya no es de maestro: se permite cambiar de destino.
    const isAdmin = (s.role === "maestro" && s.superAdmin) || Boolean(s.viewAs);
    if (!isAdmin) throw new ApiError(403, "forbidden");
    const body = bodySchema.parse(await readJson(req));
    const real = { ...s, role: "maestro" as const, viewAs: undefined };
    const effective = await applyViewAs(real, body.kind, body.id);
    if (!effective?.viewAs) throw new ApiError(404, "not_found");

    await prisma.auditLog.create({
      data: {
        actorUserId: s.userId,
        action: "view_as.started",
        entityType: body.kind === "clinica" ? "clinic" : "producer",
        entityId: body.id,
        ip: clientIp(req),
      },
    });
    const res = NextResponse.json({ ok: true, redirect: ROLE_HOME[body.kind] });
    res.cookies.set(VIEW_AS_COOKIE, encodeViewAs({ sid: s.sessionId, kind: body.kind, id: body.id }), sessionCookieOptions(VIEW_AS_TTL_SECONDS));
    return res;
  } catch (e) {
    return handleError(e);
  }
}

// Vuelve a la vista de maestro. Idempotente.
export async function DELETE(req: Request) {
  try {
    const s = await requireSession(undefined, { allowMustChange: true });
    if (s.viewAs) {
      await prisma.auditLog.create({
        data: {
          actorUserId: s.userId,
          action: "view_as.ended",
          entityType: s.viewAs.kind === "clinica" ? "clinic" : "producer",
          entityId: s.viewAs.targetId,
          ip: clientIp(req),
        },
      });
    }
    const res = NextResponse.json({ ok: true, redirect: "/maestro" });
    res.cookies.delete(VIEW_AS_COOKIE);
    return res;
  } catch (e) {
    return handleError(e);
  }
}
