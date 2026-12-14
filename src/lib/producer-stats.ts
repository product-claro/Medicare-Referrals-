import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { ApiError } from "./errors";
import { createdAtRange } from "./dates";
import { TARGET_CLOSE_RATE_PCT } from "./metrics";
import type { AuthSession } from "./auth/guard";
import { refCode } from "./referrals/serialize";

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

// Estado de cada cliente del productor (mismo alcance y rango que las cifras): una fila por referido con
// su estado, intentos y el ultimo intento (fecha y nota). Tope de filas para que la pagina no crezca sin fin;
// el Excel trae todo.
export const MAX_CLIENT_ROWS = 500;

export async function getProducerClients(s: AuthSession, q: { from?: string; to?: string }) {
  if (s.role !== "productor" || !s.producerId) throw new ApiError(403, "forbidden");
  const range = createdAtRange(q.from, q.to);
  const rows = await prisma.referral.findMany({
    where: { producerId: s.producerId, ...(range.gte || range.lt ? { assignedAt: range } : {}) },
    orderBy: [{ assignedAt: "desc" }, { id: "asc" }],
    take: MAX_CLIENT_ROWS + 1,
    select: {
      id: true,
      refNumber: true,
      firstName: true,
      lastName: true,
      phone: true,
      status: true,
      contactAttempts: true,
      assignedAt: true,
      closedAt: true,
      planName: true,
      closeReasonCode: true,
      eventName: true,
      clinic: { select: { name: true } },
    },
  });
  const truncated = rows.length > MAX_CLIENT_ROWS;
  const items = rows.slice(0, MAX_CLIENT_ROWS);
  // Ultimo intento de cada referido (contactado / sin contacto), de la bitacora de solo insercion.
  const last = items.length
    ? await prisma.$queryRaw<{ referral_id: string; occurred_at: Date; event_type: string; detail: string | null }[]>`
        SELECT DISTINCT ON (referral_id) referral_id::text, occurred_at, event_type::text, detail
          FROM referral_events
         WHERE referral_id = ANY(${items.map((r) => r.id)}::uuid[])
           AND event_type IN ('contactado', 'sin_contacto')
         ORDER BY referral_id, occurred_at DESC, id DESC`
    : [];
  const byId = new Map(last.map((e) => [e.referral_id, e]));
  return {
    truncated,
    items: items.map((r) => {
      const e = byId.get(r.id);
      return {
        id: r.id,
        ref_code: refCode(r.refNumber),
        name: `${r.firstName} ${r.lastName}`,
        phone: r.phone,
        clinic: r.clinic.name,
        event_name: r.eventName,
        status: r.status,
        attempts: r.contactAttempts,
        assigned_at: r.assignedAt?.toISOString() ?? null,
        closed_at: r.closedAt?.toISOString() ?? null,
        plan_name: r.planName,
        close_reason_code: r.closeReasonCode,
        last_attempt: e ? { at: e.occurred_at.toISOString(), result: e.event_type, note: e.detail } : null,
      };
    }),
  };
}
