"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { Candidate, CompetitiveRun, Dashboard } from "@/lib/competitive-types";
import { competitiveUrl } from "@/lib/competitive-url";
import ComparisonDashboard from "./dashboard";

type Run = Omit<CompetitiveRun, "result"> & { result?: Dashboard };
type Competitor = Omit<Candidate, "source"> & { source?: string; approved: boolean };
const field = "block w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-2.5 text-slate-100";
const primary = "rounded-xl bg-cyan-300 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-slate-200 disabled:opacity-60";
const secondary = "rounded-xl border border-slate-600 bg-slate-900 px-3 py-2 text-sm font-semibold hover:border-cyan-300";

function competitorsFor(run: Run): Competitor[] {
  return run.candidates.map(candidate => ({ ...candidate, approved: run.result ? run.result.urls.includes(candidate.url) : true }))
    .concat((run.result?.urls ?? []).filter(url => !run.candidates.some(candidate => candidate.url === url))
      .map(url => ({ name: new URL(url).hostname, url, description: "", relevance: "", similarity: "", source: "", approved: true })));
}

function reportId(input: string) {
  const value = input.trim();
  if (/^[\w-]{10}$/.test(value)) return value;
  try { return new URL(value).pathname.match(/^\/report\/([\w-]{10})\/?$/)?.[1]; }
  catch { return undefined; }
}

export default function CompetitiveWorkspace({ initialReportId, initialRunId }: { initialReportId?: string; initialRunId?: string }) {
  const [mode, setMode] = useState<"url" | "report">(initialReportId ? "report" : "url");
  const [url, setUrl] = useState("");
  const [report, setReport] = useState(initialReportId ?? "");
  const [run, setRun] = useState<Run>();
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [replacement, setReplacement] = useState("");
  const [busy, setBusy] = useState(initialRunId ? "Loading saved comparison…" : "");
  const [error, setError] = useState("");
  const chosen = competitors.filter(item => item.approved);

  useEffect(() => {
    if (!initialRunId) return;
    const controller = new AbortController();
    async function restore() {
      try {
        const response = await fetch("/api/competitive?id=" + encodeURIComponent(initialRunId!), { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw Error(result.error);
        setRun(result);
        setCompetitors(competitorsFor(result));
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Could not load the saved comparison.");
      } finally {
        if (!controller.signal.aborted) setBusy("");
      }
    }
    void restore();
    return () => controller.abort();
  }, [initialRunId]);

  async function request(payload: object, message: string) {
    if (busy) return;
    setBusy(message);
    setError("");
    try {
      const response = await fetch("/api/competitive", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Could not finish the comparison.");
      setRun(result);
      if (!("id" in payload)) setCompetitors(competitorsFor(result));
      const link = new URL(window.location.href);
      link.searchParams.set("run", result.id);
      window.history.replaceState(null, "", link);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not finish the comparison.");
    } finally {
      setBusy("");
    }
  }

  function discover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = mode === "report" ? reportId(report) : undefined;
    if (mode === "report" && !id) { setError("Enter a valid Preflight report ID or link."); return; }
    void request({ action: "discover", ...(id ? { reportId: id } : { url }) }, "Reading your site and finding relevant competitors…");
  }

  function addCompetitor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      const url = competitiveUrl(replacement);
      const existing = competitors.find(item => new URL(item.url).hostname.replace(/^www\./, "") === url.hostname.replace(/^www\./, ""));
      if (existing) { setError("That website is already in the list."); return; }
      if (competitors.length >= 8 || chosen.length >= 5) { setError("Remove a competitor before adding another."); return; }
      setCompetitors(items => [...items, { url: url.href, name: url.hostname, description: "", relevance: "", similarity: "", approved: true }]);
      setReplacement("");
    } catch { setError("Enter a valid public website URL."); }
  }

  return (
    <div className="mt-8 space-y-7">
      <form onSubmit={discover} className="rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-sm sm:p-6">
        <fieldset disabled={Boolean(busy)} className="space-y-4">
          <legend className="text-lg font-bold">Choose a website</legend>
          <div className="flex flex-wrap gap-4 text-sm font-semibold">
            <label className="flex items-center gap-2"><input type="radio" name="source" checked={mode === "url"} onChange={() => setMode("url")}/> Website URL</label>
            <label className="flex items-center gap-2"><input type="radio" name="source" checked={mode === "report"} onChange={() => setMode("report")}/> Existing Preflight report</label>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            {mode === "url" ? (
              <label className="min-w-[15rem] flex-1 text-sm font-semibold">Your website URL
                <input type="text" inputMode="url" autoCapitalize="none" spellCheck={false} className={`${field} mt-1`} value={url} onChange={event => setUrl(event.target.value)} placeholder="example.com" required/>
              </label>
            ) : (
              <label className="min-w-[15rem] flex-1 text-sm font-semibold">Report link or ID
                <input className={`${field} mt-1`} value={report} onChange={event => setReport(event.target.value)} placeholder="Paste a Preflight report link" required/>
              </label>
            )}
            <button className={primary} type="submit">Discover competitors</button>
          </div>
        </fieldset>
      </form>
      <p role="status" className="text-sm font-semibold text-cyan-300">{busy}</p>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">{error}</p>}
      {run && (
        <>
          <section className="rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-sm sm:p-6">
            <h2 className="text-xl font-bold">Market profile</h2>
            <p className="mt-1 text-sm text-slate-300">{run.url}</p>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {([
                ["Category", "category"], ["Product", "product"], ["Audience", "audience"],
                ["Value proposition", "value"], ["Business model", "businessModel"], ["Geography", "geography"],
              ] as const).map(([label, key]) => (
                <div key={key}><dt className="text-sm font-semibold text-cyan-300">{label}</dt><dd className="mt-1 text-sm text-slate-200">{run.profile[key]}</dd></div>
              ))}
            </dl>
          </section>
          <section className="rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-sm sm:p-6">
            <h2 className="text-xl font-bold">Review competitors</h2>
            <p className="mt-1 text-sm text-slate-300">{chosen.length} approved · Choose up to five sites before starting the analysis.</p>
            {run.candidates.length < 3 && <p className="mt-2 text-sm text-slate-300">Search verified fewer than three candidates. You can add competitors you know.</p>}
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {competitors.map(item => (
                <li key={item.url} className="rounded-xl border border-slate-700 bg-slate-950 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex items-center gap-2 font-semibold">
                      <input type="checkbox" checked={item.approved} disabled={Boolean(busy) || (!item.approved && chosen.length >= 5)}
                        onChange={event => setCompetitors(items => items.map(candidate => candidate.url === item.url ? { ...candidate, approved: event.target.checked } : candidate))}/>
                      {item.name}
                    </label>
                    <button type="button" disabled={Boolean(busy)} onClick={() => setCompetitors(items => items.filter(candidate => candidate.url !== item.url))}
                      className="text-xs font-semibold text-cyan-300 underline" aria-label={`Remove ${item.name}`}>Remove</button>
                  </div>
                  <a className="block break-all text-xs text-cyan-300 underline" href={item.url} target="_blank" rel="noopener noreferrer">{item.url}</a>
                  {item.description && <p className="mt-2 text-sm text-slate-200">{item.description}</p>}
                  {item.relevance && <p className="mt-1 text-sm text-slate-200">{item.relevance} {item.similarity}</p>}
                  {item.source && <a className="mt-2 inline-block text-sm font-semibold text-cyan-300 underline" href={item.source} target="_blank" rel="noopener noreferrer">Source for {item.name}</a>}
                </li>
              ))}
            </ul>
            <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={addCompetitor}>
              <label className="min-w-[15rem] flex-1 text-sm font-semibold">Add a competitor URL
                <input type="text" inputMode="url" autoCapitalize="none" spellCheck={false} required className={`${field} mt-1`} placeholder="competitor.com" value={replacement} onChange={event => setReplacement(event.target.value)} disabled={Boolean(busy)}/>
              </label>
              <button className={secondary} type="submit" disabled={Boolean(busy)}>Add competitor</button>
            </form>
            <button className={`${primary} mt-4`} type="button" disabled={Boolean(busy) || chosen.length < 1 || chosen.length > 5}
              onClick={() => void request({ action: "analyze", id: run.id, urls: chosen.map(item => item.url) },
                "Auditing the approved websites and comparing the evidence…")}>Start competitive analysis</button>
          </section>
          {run.result && <ComparisonDashboard key={run.result.createdAt} id={run.id} dashboard={run.result}/>}
        </>
      )}
    </div>
  );
}
