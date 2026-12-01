import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { ApiError } from "./errors";
import { createdAtRange } from "./dates";
import { TARGET_CLOSE_RATE_PCT } from "./metrics";
import type { AuthSession } from "./auth/guard";

// Estadisticas del productor sobre SUS referidos (los asignados actualmente a el), filtradas por fecha de
// asignacion: para el productor el referido "llega" cuando se lo asignan, no cuando la clinica lo registra.
// Tasa de cierre = inscritos / asignados (misma idea que la del maestro, con su propio denominador).

interface CountsRow {
  assigned: number;
  pending: number;
  contacted: number;
  enrolled: number;
  not_enrolled: number;
  attempts: number;
}

export async function getProducerStats(s: AuthSession, q: { from?: string; to?: string }) {
  if (s.role !== "productor" || !s.producerId) throw new ApiError(403, "forbidden");
  const range = createdAtRange(q.from, q.to);
  const where = Prisma.sql`r.producer_id = ${s.producerId}::uuid${
    range.gte ? Prisma.sql` AND r.assigned_at >= ${range.gte}::timestamptz` : Prisma.empty
  }${range.lt ? Prisma.sql` AND r.assigned_at < ${range.lt}::timestamptz` : Prisma.empty}`;

  const [[counts], reasons] = await Promise.all([
    prisma.$queryRaw<CountsRow[]>`
      SELECT count(*)::int                                                           AS assigned,
             count(*) FILTER (WHERE r.status IN ('asignado','sin_contacto'))::int    AS pending,
             count(*) FILTER (WHERE r.status = 'contactado')::int                    AS contacted,
             count(*) FILTER (WHERE r.status = 'inscrito')::int                      AS enrolled,
             count(*) FILTER (WHERE r.status = 'no_inscrito')::int                   AS not_enrolled,
             coalesce(sum(r.contact_attempts), 0)::int                               AS attempts
        FROM referrals r
       WHERE ${where}`,
    prisma.$queryRaw<{ code: string; label_es: string; label_en: string; count: number }[]>`
      SELECT cr.code, cr.label_es, cr.label_en, count(r.id)::int AS count
        FROM referrals r
        JOIN close_reasons cr ON cr.code = r.close_reason_code AND cr.applies_to = 'no_inscrito'
       WHERE r.status = 'no_inscrito' AND ${where}
       GROUP BY cr.code, cr.label_es, cr.label_en, cr.sort_order
       ORDER BY count DESC, cr.sort_order`,
  ]);

  const c: CountsRow = counts ?? { assigned: 0, pending: 0, contacted: 0, enrolled: 0, not_enrolled: 0, attempts: 0 };
  return {
    range: { from: q.from ?? null, to: q.to ?? null },
    target_close_rate_pct: TARGET_CLOSE_RATE_PCT,
    ...c,
    close_rate_pct: c.assigned > 0 ? Math.round((1000 * c.enrolled) / c.assigned) / 10 : null,
    avg_attempts: c.assigned > 0 ? Math.round((10 * c.attempts) / c.assigned) / 10 : null,
    not_enrolled_reasons: reasons,
  };
}
