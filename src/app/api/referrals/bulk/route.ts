import { handleError, ApiError } from "@/lib/errors";
import { json } from "@/lib/http";
import { requireSession } from "@/lib/auth/guard";
import { bulkCreateReferrals, eventNameSchema, MAX_FILE_BYTES } from "@/lib/referrals/import";

export const dynamic = "force-dynamic";

// Carga masiva de prospectos de un evento (ver /api/referrals/template). Solo la clinica registra.
// multipart/form-data: file (.xlsx) y event_name. Fila por fila: una invalida no aborta el archivo.
export async function POST(req: Request) {
  try {
    const s = await requireSession(["clinica"]);
    const form = await req.formData().catch(() => {
      throw new ApiError(400, "file_required");
    });
    const event = eventNameSchema.safeParse(form.get("event_name") ?? "");
    if (!event.success) throw new ApiError(422, "event_name_required");
    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) throw new ApiError(400, "file_required");
    if (file.size > MAX_FILE_BYTES) throw new ApiError(400, "file_too_large");

    const results = await bulkCreateReferrals(s, event.data, Buffer.from(await file.arrayBuffer()));
    const created = results.filter((r) => r.status === "created").length;
    return json({ items: results, created, errors: results.length - created, total: results.length });
  } catch (e) {
    return handleError(e);
  }
}
