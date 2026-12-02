import { handleError } from "@/lib/errors";
import { json } from "@/lib/http";
import { requireSession } from "@/lib/auth/guard";
import { listAllUsers } from "@/lib/directory";

export const dynamic = "force-dynamic";

// Todas las cuentas con acceso y su rol (maestro, administrador maestro, administrador o personal de
// clinica, productor). Solo lectura; cualquier maestro puede consultarla.
export async function GET() {
  try {
    await requireSession(["maestro"]);
    return json(await listAllUsers());
  } catch (e) {
    return handleError(e);
  }
}
