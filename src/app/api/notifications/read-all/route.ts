import { handleError } from "@/lib/errors";
import { json } from "@/lib/http";
import { requireSession } from "@/lib/auth/guard";
import { markAllReadApi } from "@/lib/notifications";

export const dynamic = "force-dynamic";

// "Marcar todo como leido" de la bandeja de entrada del productor.
export async function POST() {
  try {
    const s = await requireSession(["productor"]);
    return json(await markAllReadApi(s));
  } catch (e) {
    return handleError(e);
  }
}
