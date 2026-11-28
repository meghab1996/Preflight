"use client";

import { useState } from "react";
import type { Dashboard, DashboardSite, MeasuredScores } from "@/lib/competitive-types";

const card = "rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6";
const metricNames: [keyof MeasuredScores, string][] = [["seo", "SEO"], ["performance", "Performance"], ["accessibility", "Accessibility"]];
const readiness = ({ scores }: DashboardSite) => {
  const values = Object.values(scores);
  return values.every((value): value is number => value !== null)
    ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
};
const detailGroups = {
  Hero: ["hero", "title", "description"],
  Navigation: ["navigation", "headings"],
  Pricing: ["pricing", "trust"],
  Features: ["content"],
  "Calls to action": ["cta", "forms"],
  "Technical evidence": [],
} as const;

export default function ComparisonDashboard({ id, dashboard }: { id: string; dashboard: Dashboard }) {
  const [focus, setFocus] = useState<keyof typeof detailGroups>("Hero");
  const [category, setCategory] = useState("All categories");
  const [priority, setPriority] = useState("All priorities");
  const { sites, interpretation } = dashboard;
  const own = sites[0];
  const analyzed = sites.slice(1).filter(site => !site.error);
  const strength = interpretation?.observations.find(item => item.kind === "Advantage");
  const gap = interpretation?.observations.find(item => item.kind === "Gap" || item.kind === "Opportunity");
  const recommendations = interpretation?.recommendations ?? [];
  const filtered = recommendations.filter(item =>
    (category === "All categories" || category === item.category) && (priority === "All priorities" || priority === item.priority));
  const technical = readiness(own);
  const benchmark = analyzed.map(readiness).filter((score): score is number => score !== null);
  const average = benchmark.length ? Math.round(benchmark.reduce((sum, value) => sum + value, 0) / benchmark.length) : null;

  function Evidence({ ids }: { ids: string[] }) {
    if (!ids.length) return null;
    return (
      <details className="mt-3 text-xs">
        <summary className="cursor-pointer font-semibold text-violet-800">Supporting evidence ({ids.length})</summary>
        <ul className="mt-2 space-y-2 text-slate-700">
          {ids.map(ref => {
            const [index, key] = ref.split(":", 2);
            const site = sites[Number(index)];
            const fact = site?.facts.find(item => item.id === key);
            if (!fact) return null;
            return <li key={ref}><strong>{site.name} · {fact.label}</strong><br/>{fact.value} <a className="text-violet-800 underline" href={site.url} target="_blank" rel="noopener noreferrer">View page</a></li>;
          })}
        </ul>
      </details>
    );
  }

  return (
    <div className="space-y-6" aria-label="Comparison dashboard">
      <section className={card}>
        <h2 className="text-2xl font-bold">Market overview</h2>
        <p className="mt-1 text-sm text-slate-600">{own.url} · {analyzed.length} of {sites.length - 1} competitors analysed</p>
        <div className="mt-5 grid gap-3 lg:grid-cols-3">
          <div className="rounded-xl bg-violet-50 p-4">
            <h3 className="text-sm font-semibold text-violet-900">Competitive readiness</h3>
            <p className="mt-2 text-3xl font-bold text-violet-950">{technical === null ? "Unavailable" : `${technical}/100`}</p>
            <p className="mt-2 text-sm text-slate-700">{average === null ? "Peer benchmark unavailable" : `Peer average ${average}/100 across ${benchmark.length} scored ${benchmark.length === 1 ? "peer" : "peers"}`}</p>
          </div>
          <div className="rounded-xl bg-stone-50 p-4">
            <h3 className="text-sm font-semibold">Strongest competitive advantage</h3>
            <p className="mt-2 text-sm text-slate-700">{strength?.text || "No supported advantage identified in this comparison."}</p>
            {strength && <Evidence ids={strength.evidence}/>}
          </div>
          <div className="rounded-xl bg-stone-50 p-4">
            <h3 className="text-sm font-semibold">Biggest improvement opportunity</h3>
            <p className="mt-2 text-sm text-slate-700">{recommendations[0]?.improvement || gap?.text || "More evidence is needed to identify an opportunity."}</p>
            <Evidence ids={recommendations[0]?.evidence ?? gap?.evidence ?? []}/>
          </div>
        </div>
        <p className="mt-4 text-xs leading-5 text-slate-600">Readiness is the equal-weight average of mobile Lighthouse SEO, performance, and accessibility when all three are available. Peer averages include complete scores only. UX, messaging, and conversion labels are AI assessments of the public pages. Conversion rates and private journeys were outside this comparison.</p>
      </section>

      <section className={card}>
        <h2 className="text-xl font-bold">Competitor comparison</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[46rem] text-left text-sm">
            <caption className="sr-only">Mobile Lighthouse scores and qualitative AI assessments</caption>
            <thead className="border-b border-stone-300 text-slate-700">
              <tr>
                <th className="p-2" scope="col">Website</th>
                {metricNames.map(([key, label]) => <th key={key} className="p-2" scope="col">{label}</th>)}
                {["Design and UX", "Messaging", "Conversion readiness"].map(label => <th key={label} className="p-2" scope="col">{label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {sites.map((site, index) => {
                const review = interpretation?.assessments.find(row => row.site === index);
                return (
                  <tr key={index} className={index === 0 ? "bg-violet-50" : undefined}>
                    <th scope="row" className="p-2 align-top font-semibold">
                      <a className="text-violet-800 underline" href={site.url} target="_blank" rel="noopener noreferrer">{site.name}</a>
                      {index === 0 && <span className="block text-xs text-slate-600">Your website</span>}
                      {site.error && <span className="block max-w-48 text-xs text-rose-800">{site.error}</span>}
                    </th>
                    {metricNames.map(([key, label]) => {
                      const score = site.scores[key];
                      return <td key={key} className="p-2">{score === null ? "Unavailable" : <>
                        <span className="font-semibold">{score}</span>
                        <meter className="block h-2 w-full min-w-14 accent-violet-700" min={0} max={100} value={score} aria-label={`${site.name} ${label}`}/>
                      </>}</td>;
                    })}
                    <td className="p-2">{review?.ux ?? "Unavailable"}{review && <Evidence ids={review.evidence}/>}</td>
                    <td className="p-2">{review?.messaging ?? "Unavailable"}</td>
                    <td className="p-2">{review?.conversion ?? "Unavailable"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-xl font-bold">Visual comparison</h2>
        <div role="group" aria-label="Website evidence filters" className="mt-3 flex flex-wrap gap-2">
          {Object.keys(detailGroups).map(label => <button key={label} type="button" aria-pressed={focus === label}
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${focus === label ? "border-violet-700 bg-violet-700 text-white" : "border-stone-300 hover:border-violet-500"}`}
            onClick={() => setFocus(label as keyof typeof detailGroups)}>{label}</button>)}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sites.map((site, index) => {
            const selected = detailGroups[focus] as readonly string[];
            const facts = site.facts.filter(fact => focus === "Technical evidence" ? !["content", "navigation", "cta", "pricing", "trust", "hero"].includes(fact.id) : selected.includes(fact.id));
            return (
              <article key={index} className="min-w-0 overflow-hidden rounded-xl border border-stone-200">
                <h3 className="bg-stone-100 px-4 py-2 font-semibold">{site.name}</h3>
                <div className="max-h-72 overflow-auto bg-stone-50" tabIndex={0} aria-label={`${site.name} screenshot preview`}>
                  {site.hasScreenshot ? <img className="block h-auto w-full" loading="lazy"
                    src={`/api/competitive/${id}/${index}?v=${encodeURIComponent(dashboard.createdAt)}`} alt={`Mobile Lighthouse screenshot of ${site.name}`}/>
                    : <p className="p-4 text-sm text-slate-600">Screenshot unavailable.</p>}
                </div>
                <dl className="space-y-2 p-4 text-sm">
                  {facts.length ? facts.map(fact => <div key={fact.id}><dt className="font-semibold">{fact.label}</dt><dd className="break-words text-slate-700">{fact.value}</dd></div>)
                    : <div><dt className="font-semibold">{focus}</dt><dd className="text-slate-600">No evidence collected for this view.</dd></div>}
                </dl>
              </article>
            );
          })}
        </div>
      </section>

      <section className={card}>
        <h2 className="text-xl font-bold">Strengths, gaps, and opportunities</h2>
        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          {(["Advantage", "Gap", "Opportunity"] as const).map(kind => {
            const matching = interpretation?.observations.filter(item => item.kind === kind) ?? [];
            return <div key={kind} className="rounded-xl bg-stone-50 p-4"><h3 className="font-semibold">{kind}</h3>
              {matching.length ? matching.map((item, index) => <div key={index} className="mt-2 text-sm"><p>{item.text}</p><Evidence ids={item.evidence}/></div>)
                : <p className="mt-2 text-sm text-slate-600">Insufficient comparative evidence.</p>}
            </div>;
          })}
        </div>
      </section>

      <section className={card}>
        <h2 className="text-xl font-bold">AI improvement recommendations</h2>
        <div className="my-4 flex flex-wrap gap-3 text-sm">
          <label>Category <select className="rounded-lg border border-stone-300 p-1.5" value={category} onChange={event => setCategory(event.target.value)}>
            {["All categories", ...new Set(recommendations.map(item => item.category))].map(label => <option key={label}>{label}</option>)}
          </select></label>
          <label>Priority <select className="rounded-lg border border-stone-300 p-1.5" value={priority} onChange={event => setPriority(event.target.value)}>
            {["All priorities", "High", "Medium", "Low"].map(label => <option key={label}>{label}</option>)}
          </select></label>
        </div>
        {!interpretation && <p className="text-sm text-slate-600">AI assessment is unavailable for this run. Check the available evidence above or run the analysis again.</p>}
        {interpretation && !filtered.length && <p className="text-sm text-slate-600">No supported recommendations match these filters.</p>}
        <div className="grid gap-3 lg:grid-cols-2">
          {filtered.map((item, index) => (
            <article key={index} className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm">
              <h3 className="text-base font-bold">{item.title}</h3>
              <p className="mt-1 font-semibold text-violet-900">{item.category} · {item.priority} priority · {item.effort} effort</p>
              <dl className="mt-3 space-y-2">
                {[["What competitors do", item.competitor], ["What your website does", item.current], ["Why it matters", item.why],
                  ["Recommended change", item.improvement], ["Example direction", item.example]].filter(([, value]) => value).map(([label, value]) =>
                  <div key={label}><dt className="font-semibold">{label}</dt><dd className="text-slate-700">{value}</dd></div>)}
              </dl>
              <Evidence ids={item.evidence}/>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
