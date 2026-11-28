"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { InspectionIssue, InspectionMode, IssueCategory, IssueRect, IssueSeverity } from "@/lib/inspection-types";
import { categoryGuidance, recommendations } from "./inspection-guidance";

type Preview = { url: string | null; width?: number; height?: number; fullPage: boolean; audited: boolean; issues: InspectionIssue[] };
type Fix = { id: string; fix: string; why?: string };
const categories: Record<IssueCategory, string> = {
  accessibility: "Accessibility", seo: "SEO", performance: "Performance", ux: "UX recommendations",
};
const severities: Record<IssueSeverity, { label: string; badge: string; marker: string }> = {
  critical: { label: "Critical", badge: "bg-red-100 text-red-900", marker: "bg-red-800" },
  high: { label: "High", badge: "bg-rose-100 text-rose-900", marker: "bg-rose-700" },
  medium: { label: "Medium", badge: "bg-orange-100 text-orange-900", marker: "bg-orange-800" },
  low: { label: "Low", badge: "bg-blue-100 text-blue-900", marker: "bg-blue-800" },
};

function loadedImageState(image: HTMLImageElement, fullPage: boolean, width: number, height: number) {
  if (image.naturalWidth === 0) return "failed";
  return fullPage && Math.abs(image.naturalHeight * width / image.naturalWidth - height) <= 1 ? "aligned" : "loaded";
}

function boxPosition(rect: IssueRect, width: number, height: number) {
  return {
    left: `${100 * rect.left / width}%`, top: `${100 * rect.top / height}%`,
    width: `${100 * rect.width / width}%`, height: `${100 * rect.height / height}%`,
  };
}

export default function InspectionPanel({ siteUrl, previews, fixes }: {
  siteUrl: string; previews: Record<InspectionMode, Preview>; fixes: Fix[];
}) {
  const heading = useId();
  const defaultMode = previews.desktop.url || (!previews.mobile.url && previews.desktop.audited) ? "desktop" : "mobile";
  const [mode, setMode] = useState<InspectionMode>(defaultMode);
  const [category, setCategory] = useState<IssueCategory | "all">("all");
  const [severity, setSeverity] = useState<IssueSeverity | "all">("all");
  const [selection, setSelection] = useState<{ index: number; element: number } | null>(null);
  const [imageState, setImageState] = useState<Record<string, "aligned" | "loaded" | "failed">>({});
  const [copyStatus, setCopyStatus] = useState("");
  const viewport = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const issueList = useRef<HTMLUListElement>(null);
  const preview = previews[mode];
  const imageStatus = preview.url ? imageState[preview.url] : undefined;
  const width = preview.width ?? 1;
  const height = preview.height ?? 1;
  const issues = preview.issues.map((issue, index) => ({ issue, index })).filter(({ issue }) =>
    (category === "all" || category === issue.category) && (severity === "all" || severity === issue.severity));
  const selected = issues.find(({ index }) => index === selection?.index);
  const element = selected?.issue.elements[selection?.element ?? -1];
  const coordinates = imageStatus === "aligned" ? element?.rect : undefined;
  const selectedIndex = selected?.index;

  useEffect(() => {
    const image = imageRef.current;
    const url = preview.url;
    if (!image?.complete || !url) return;
    const status = loadedImageState(image, preview.fullPage, width, height);
    setImageState(previous => previous[url] === status ? previous : { ...previous, [url]: status });
  }, [preview.url, preview.fullPage, width, height]);

  useEffect(() => {
    const frame = viewport.current;
    const image = imageRef.current;
    if (!frame || !image || !coordinates) return;
    const middle = (coordinates.top + coordinates.height / 2) / height * image.clientHeight;
    frame.scrollTo({ top: Math.max(0, middle - frame.clientHeight / 2), behavior: "instant" });
  }, [coordinates, height]);

  useEffect(() => {
    const list = issueList.current;
    const row = list?.querySelector<HTMLElement>(`[data-issue-index="${selectedIndex}"]`);
    if (!list || !row) return;
    const offset = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (offset < 0 || offset + row.offsetHeight > list.clientHeight) list.scrollTop += offset;
  }, [selectedIndex]);

  function select(index: number, element: number) {
    setSelection({ index, element });
    setCopyStatus("");
  }

  function switchMode(next: InspectionMode) {
    setMode(next);
    setSelection(null);
    setCopyStatus("");
    viewport.current?.scrollTo({ top: 0 });
  }

  const issue = selected?.issue;
  const recommendation = issue ? recommendations[issue.id] : undefined;
  const savedFix = issue?.category === "accessibility" ? fixes.find(fix => fix.id === issue.id) : undefined;
  const example = savedFix?.fix || recommendation?.example;
  const guidance = recommendation?.text || (issue ? categoryGuidance[issue.category] : "");
  const fixText = [guidance, example].filter(Boolean).join("\n\n");
  const host = new URL(siteUrl).hostname;

  async function copyFix() {
    try {
      await navigator.clipboard.writeText(fixText);
      setCopyStatus("Fix copied.");
    } catch {
      setCopyStatus("Could not copy the fix. Select the text to copy it manually.");
    }
  }

  return (
    <section aria-labelledby={heading} className="mt-8 overflow-hidden rounded-3xl border border-slate-700 bg-slate-950 p-4 text-slate-100 shadow-lg sm:p-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id={heading} className="text-2xl font-bold tracking-tight">Visual Website Inspection</h2>
          <p className="mt-1 text-sm text-slate-300">Select a marker or finding to see what needs attention.</p>
        </div>
        <div role="group" aria-label="Screenshot viewport" className="flex gap-1 rounded-xl border border-slate-600 bg-slate-900 p-1">
          {(["desktop", "mobile"] as const).map(option => (
            <button key={option} type="button" aria-pressed={mode === option} onClick={() => switchMode(option)}
              className={`rounded-lg px-3 py-2 text-sm font-semibold capitalize ${mode === option ? "bg-cyan-300 text-slate-950" : "text-slate-200 hover:bg-slate-800"}`}>
              {option}
            </button>
          ))}
        </div>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <div className="min-w-0 rounded-2xl border border-slate-600 bg-slate-900 shadow-sm">
          <div className="flex items-center gap-3 rounded-t-2xl border-b border-slate-700 bg-slate-800 p-3">
            <span aria-hidden="true" className="flex gap-1.5"><span className="size-2 rounded-full bg-rose-400"/><span className="size-2 rounded-full bg-amber-400"/><span className="size-2 rounded-full bg-emerald-400"/></span>
            <span className="min-w-0 flex-1 truncate rounded-md border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-200">{host}</span>
          </div>
          <div ref={viewport} tabIndex={0} role="region" aria-label={`${mode} screenshot preview`} className="max-h-[34rem] overflow-auto rounded-b-2xl bg-slate-800">
            {preview.url && imageStatus !== "failed" ? (
              <div className="relative isolate mx-auto w-full bg-slate-900" style={{ maxWidth: mode === "mobile" ? "26rem" : undefined }}>
                {!imageStatus && <p role="status" className="p-5 text-sm text-slate-300">Loading screenshot…</p>}
                <img key={preview.url} ref={imageRef} src={preview.url} width={preview.width} height={preview.height}
                  alt={`Lighthouse ${mode} screenshot of ${host}`} className="block h-auto w-full"
                  onLoad={event => {
                    const status = loadedImageState(event.currentTarget, preview.fullPage, width, height);
                    setImageState(previous => ({ ...previous, [preview.url!]: status }));
                  }}
                  onError={() => setImageState(previous => ({ ...previous, [preview.url!]: "failed" }))}
                />
                {coordinates && <div data-testid="inspection-highlight" aria-hidden="true"
                  className="pointer-events-none absolute z-10 rounded-sm border-2 border-cyan-300 bg-cyan-300/25 ring-2 ring-white"
                  style={boxPosition(coordinates, width, height)}/>}
                {imageStatus === "aligned" && issues.flatMap(({ issue, index }) => issue.elements.map(({ rect }, element) => {
                  if (!rect) return null;
                  const active = selection?.index === index && selection.element === element;
                  return (
                    <button type="button" key={`${index}-${element}`}
                      aria-pressed={active} aria-label={`Issue ${index + 1}: ${issue.title}, element ${element + 1}`}
                      onClick={() => select(index, element)} data-testid="inspection-marker"
                      style={{ left: `${100 * (rect.left + rect.width / 2) / width}%`, top: `${100 * (rect.top + rect.height / 2) / height}%` }}
                      className={`absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white shadow ${severities[issue.severity].marker} ${active ? "z-30 ring-4 ring-cyan-300" : "z-20 hover:z-30 focus-visible:z-30"}`}>
                      {index + 1}
                    </button>
                  );
                }))}
              </div>
            ) : (
              <div className="p-8 text-center">
                <p className="font-semibold">Screenshot unavailable</p>
                <p className="mt-2 text-sm text-slate-300">Re-scan to try capturing this viewport again. Any available findings are listed alongside the preview.</p>
              </div>
            )}
          </div>
        </div>
        <aside aria-label="Inspection findings" className="min-w-0 space-y-3">
          <h3 className="font-bold">{preview.issues.length} {preview.issues.length === 1 ? "finding" : "findings"}</h3>
          <div className="grid grid-cols-2 gap-2">
            <label className="grid min-w-0 gap-1 text-xs font-semibold text-slate-200">Category
              <select value={category} onChange={event => { setCategory(event.target.value as typeof category); setSelection(null); }}
                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2 py-2 text-sm">
                <option value="all">All issues</option>
                {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="grid min-w-0 gap-1 text-xs font-semibold text-slate-200">Severity
              <select value={severity} onChange={event => { setSeverity(event.target.value as typeof severity); setSelection(null); }}
                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2 py-2 text-sm">
                <option value="all">All severities</option>
                {Object.entries(severities).map(([value, level]) => <option key={value} value={value}>{level.label}</option>)}
              </select>
            </label>
          </div>
          {issues.length ? (
            <ul ref={issueList} className="max-h-72 space-y-2 overflow-auto p-1" aria-label="Filtered findings">
              {issues.map(({ issue, index }) => {
                const mapped = issue.elements.findIndex(item => item.rect);
                return <li key={`${issue.category}-${issue.id}`}>
                  <button type="button" data-issue-index={index} aria-pressed={selectedIndex === index} onClick={() => select(index, Math.max(0, mapped))}
                    className={`w-full rounded-xl border p-3 text-left text-sm ${selectedIndex === index ? "border-cyan-300 bg-slate-800" : "border-slate-700 bg-slate-900 hover:border-cyan-300"}`}>
                    <span className="block font-semibold">{index + 1}. {issue.title}</span>
                    <span className="my-1 flex flex-wrap items-center gap-2 text-xs">
                      <span className={`rounded-full px-2 py-0.5 font-semibold ${severities[issue.severity].badge}`}>{severities[issue.severity].label}</span>
                      <span className="text-slate-300">{categories[issue.category]}</span>
                    </span>
                    <span className="line-clamp-2 text-xs text-slate-300">{issue.description}</span>
                    {(mapped < 0 || imageStatus === "loaded" || imageStatus === "failed") && <span className="mt-1 block text-xs text-slate-300">Location unavailable</span>}
                  </button>
                </li>;
              })}
            </ul>
          ) : <p role="status" className="rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm text-slate-300">
            {!preview.audited ? "No audit results are available for this viewport. Re-scan to try again."
              : preview.issues.length ? "No findings match these filters." : "No findings were reported in this viewport."}
          </p>}
          {issue && (
            <article aria-label="Selected issue details" className="space-y-3 break-words rounded-xl border border-slate-600 bg-slate-900 p-4 text-sm">
              <div>
                <h4 className="text-base font-bold">{(selectedIndex ?? 0) + 1}. {issue.title}</h4>
                <p className="mt-1 text-xs font-semibold text-cyan-300">{severities[issue.severity].label} · {categories[issue.category]}</p>
              </div>
              <div><h5 className="font-semibold">Why it matters</h5><p className="mt-1 text-slate-200">{issue.description || "Lighthouse flagged this finding during the audit."}</p></div>
              {(element?.selector || element?.snippet || element?.explanation) && <div>
                <h5 className="font-semibold">Affected element</h5>
                {element.selector && <code className="block break-all text-xs text-cyan-300">{element.selector}</code>}
                {element.snippet && <pre className="mt-1 max-w-full overflow-auto rounded-lg bg-slate-800 p-2 text-xs">{element.snippet}</pre>}
                {element.explanation && <p className="mt-1 whitespace-pre-line text-xs text-slate-200">{element.explanation}</p>}
              </div>}
              <div><h5 className="font-semibold">Recommended fix</h5><p className="mt-1 text-slate-200">{guidance}</p>
                {issue.guidance && <a href={issue.guidance} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-cyan-300 underline">Read Lighthouse guidance</a>}
              </div>
              {example && <div>
                <h5 className="font-semibold">{savedFix ? "AI example for this audit" : "Example corrected code"}</h5>
                <pre className="mt-1 max-w-full overflow-auto rounded-lg bg-slate-800 p-2 text-xs">{example}</pre>
              </div>}
              <button type="button" onClick={copyFix} className="rounded-lg bg-cyan-300 px-3 py-2 font-semibold text-slate-950 hover:bg-slate-200">Copy fix</button>
              <p role="status" className="text-xs text-slate-200">{copyStatus}</p>
            </article>
          )}
        </aside>
      </div>
    </section>
  );
}
