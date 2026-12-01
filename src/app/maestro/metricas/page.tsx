import { requirePageSession } from "@/lib/auth/guard";
import { i18nFor } from "@/i18n/server";
import { isValidYmd } from "@/lib/dates";
import { getMetrics } from "@/lib/metrics";
import { MetricsView } from "./metrics-view";

export const dynamic = "force-dynamic";

export default async function MaestroMetricas(props: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const searchParams = await props.searchParams;
  const s = await requirePageSession(["maestro"]);
  const { locale, d, tr } = await i18nFor(s.locale);
  const mm = d.master.metrics;

  let from = searchParams.from && isValidYmd(searchParams.from) ? searchParams.from : undefined;
  let to = searchParams.to && isValidYmd(searchParams.to) ? searchParams.to : undefined;
  let invalidRange = false;
  if (from && to && from > to) {
    from = undefined;
    to = undefined;
    invalidRange = true;
  }

  // Misma logica que GET /api/metrics (src/lib/metrics.ts).
  const data = await getMetrics({ from, to });
  const target = data.target_close_rate_pct;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">{mm.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{mm.definition}</p>
      </div>
      <MetricsView
        data={data}
        mm={mm}
        producerType={d.producer_type}
        locale={locale}
        from={from}
        to={to}
        invalidRange={invalidRange}
        targetText={tr("master.metrics.target", { target })}
        baselineText={tr("master.metrics.baseline", { baseline: data.baseline_close_rate_pct })}
      />
    </div>
  );
}
