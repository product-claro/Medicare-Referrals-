import { handleError } from "@/lib/errors";
import { json, parseId, readJson } from "@/lib/http";
import { requireSession } from "@/lib/auth/guard";
import { createProducerUserSchema } from "@/lib/referrals/schemas";
import { createProducerUser } from "@/lib/directory";

export const dynamic = "force-dynamic";

// Crea el usuario de acceso de un productor que no tiene (contrasena temporal, se muestra una sola vez).
// Resetear contrasena y quitar/devolver acceso van por PATCH /api/users/{id}, igual que los demas roles.
export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const s = await requireSession(["maestro"]);
    const id = parseId(params.id);
    const body = createProducerUserSchema.parse(await readJson(req));
    return json(await createProducerUser(s.userId, id, body), 201);
  } catch (e) {
    return handleError(e);
  }
}
