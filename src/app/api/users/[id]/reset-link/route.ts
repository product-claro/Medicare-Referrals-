import { handleError } from "@/lib/errors";
import { json, parseId } from "@/lib/http";
import { requireSession } from "@/lib/auth/guard";
import { ApiError } from "@/lib/errors";
import { prisma } from "@/lib/db";
import { sendResetLink } from "@/lib/email/account-emails";

export const dynamic = "force-dynamic";

// El maestro manda por correo un enlace para que la persona elija una contrasena nueva (vence en 2 h).
// Las cuentas de maestro solo las administra un administrador maestro, igual que en PATCH /api/users/{id}.
export async function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const s = await requireSession(["maestro"]);
    const id = parseId(params.id);
    const target = await prisma.user.findUnique({ where: { id }, select: { role: true } });
    if (!target) throw new ApiError(404, "not_found");
    if (target.role === "maestro" && !s.superAdmin) throw new ApiError(403, "forbidden");
    return json(await sendResetLink(s.userId, id));
  } catch (e) {
    return handleError(e);
  }
}
