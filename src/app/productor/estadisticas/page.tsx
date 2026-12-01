import { requirePageSession } from "@/lib/auth/guard";
import { i18nFor } from "@/i18n/server";
import { isValidYmd } from "@/lib/dates";
import { getProducerStats } from "@/lib/producer-stats";
import { StatsView } from "./stats-view";

export const dynamic = "force-dynamic";

// Panel del productor: sus propios numeros (asignados, por trabajar, inscritos, intentos, tasa de cierre).
export default async function ProductorEstadisticas(props: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const searchParams = await props.searchParams;
  const s = await requirePageSession(["productor"]);
  const { locale, d } = await i18nFor(s.locale);
  const st = d.producer.stats;

  let from = searchParams.from && isValidYmd(searchParams.from) ? searchParams.from : undefined;
  let to = searchParams.to && isValidYmd(searchParams.to) ? searchParams.to : undefined;
  let invalidRange = false;
  if (from && to && from > to) {
    from = undefined;
    to = undefined;
    invalidRange = true;
  }

  const data = await getProducerStats(s, { from, to });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">{st.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{st.subtitle}</p>
      </div>
      <StatsView data={data} st={st} errors={d.errors} locale={locale} from={from} to={to} invalidRange={invalidRange} />
    </div>
  );
}
