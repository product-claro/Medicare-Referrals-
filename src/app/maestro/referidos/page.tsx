import { requirePageSession } from "@/lib/auth/guard";
import { i18nFor } from "@/i18n/server";
import { appTimezone, isValidYmd } from "@/lib/dates";
import { listClinics, listProducers } from "@/lib/directory";
import { listQuerySchema, uuid } from "@/lib/referrals/schemas";
import { listReferrals } from "@/lib/referrals/service";
import { ALL_STATUSES } from "@/lib/referrals/transitions";
import { ReferralsExplorer } from "./referrals-explorer";
import type { MasterReferral, ProducerOption, UiText } from "../types";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

type SP = { status?: string; clinic_id?: string; producer_id?: string; from?: string; to?: string; page?: string };

// Todos los referidos de todas las clinicas. Los filtros son no sensibles (van en la URL);
// la busqueda por nombre/telefono se hace por POST desde el componente cliente (una sola barra).
export default async function MaestroReferidos(props: { searchParams: Promise<SP> }) {
  const searchParams = await props.searchParams;
  const s = await requirePageSession(["maestro"]);
  const { locale, d } = await i18nFor(s.locale);

  const status = (ALL_STATUSES as readonly string[]).includes(searchParams.status ?? "")
    ? (searchParams.status as (typeof ALL_STATUSES)[number])
    : undefined;
  const clinicId = uuid.safeParse(searchParams.clinic_id).success ? searchParams.clinic_id : undefined;
  const producerId = uuid.safeParse(searchParams.producer_id).success ? searchParams.producer_id : undefined;
  let from = searchParams.from && isValidYmd(searchParams.from) ? searchParams.from : undefined;
  let to = searchParams.to && isValidYmd(searchParams.to) ? searchParams.to : undefined;
  if (from && to && from > to) {
    from = undefined;
    to = undefined;
  }
  const parsedPage = Number(searchParams.page);
  const page = Number.isInteger(parsedPage) && parsedPage >= 1 && parsedPage <= 10_000 ? parsedPage : 1;

  const q = listQuerySchema.parse({
    ...(status ? { status } : {}),
    ...(clinicId ? { clinic_id: clinicId } : {}),
    ...(producerId ? { producer_id: producerId } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    page,
    page_size: PAGE_SIZE,
  });

  const [res, clinics, producersAll, producersActive] = await Promise.all([
    listReferrals(s, q),
    listClinics("all"),
    listProducers("all"),
    listProducers("true"),
  ]);
  const text: UiText = { m: d.master, common: d.common, status: d.status, producerType: d.producer_type, errors: d.errors };
  const r = d.master.referrals;
  const filters = { status, clinicId, producerId, from, to };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">{r.title}</h1>

      <ReferralsExplorer
        // Al cambiar de pagina / filtros se vuelve a montar y se descarta la busqueda en curso.
        key={JSON.stringify({ ...filters, page })}
        initial={res.items as unknown as MasterReferral[]}
        total={res.total}
        page={page}
        pageSize={PAGE_SIZE}
        filters={filters}
        statuses={ALL_STATUSES}
        clinics={clinics.items.map((c) => ({ id: c.id, name: c.name }))}
        producersAll={producersAll.items.map((p) => ({ id: p.id, name: p.full_name }))}
        producers={producersActive.items as unknown as ProducerOption[]}
        text={text}
        locale={locale}
        timezone={appTimezone()}
      />
    </div>
  );
}
