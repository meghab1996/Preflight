"use client";

import { useEffect, useId, useState } from "react";
import { formatPlatformChecklist, platformNames, type Platform, type PlatformFixes } from "@/lib/platforms";
import type { Report } from "@/lib/types";
import FixPromptActions from "./fix-prompt";

type Props = {
  id: string;
  scannedAt: string;
  detectedPlatform: Platform;
  initialCache: PlatformFixes;
  fixes: NonNullable<Report["kit"]>["fixes"];
  prompt: string;
};

export default function PlatformFixPanel({ id, scannedAt, detectedPlatform, initialCache, fixes, prompt }: Props) {
  const selectId = useId();
  const [platform, setPlatform] = useState(detectedPlatform);
  const [cache, setCache] = useState(initialCache);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const selected = platform === "custom" ? undefined : cache[platform];
  const hasFixes = fixes.length > 0;
  const loading = platform !== "custom" && hasFixes && !selected && !error;

  useEffect(() => {
    if (platform === "custom" || !hasFixes || selected) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function load(attempt = 0) {
      try {
        const response = await fetch("/api/platform-fixes", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id, platform, scannedAt }),
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 202 && attempt < 65) {
          timer = setTimeout(() => void load(attempt + 1), 2000);
          return;
        }
        const result = await response.json();
        if (!response.ok || !Array.isArray(result.fixes)) {
          throw new Error(result.error || "Platform fixes are still unavailable. Try again shortly.");
        }
        if (!controller.signal.aborted) setCache(previous => ({ ...previous, [platform]: result.fixes }));
      } catch (error) {
        if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Could not load platform fixes.");
      }
    }

    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [id, scannedAt, platform, selected, hasFixes, retry]);

  const stepsById = new Map(selected?.map(fix => [fix.auditId, fix]));
  const checklist = platform !== "custom" && selected?.length
    ? formatPlatformChecklist(platform, selected, Object.fromEntries(fixes.map(fix => [fix.id, fix.problem])))
    : "";

  return (
    <section className="rounded-xl border border-slate-700 p-5">
      <h3 className="font-bold">All accessibility fixes</h3>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label htmlFor={selectId} className="text-sm font-semibold">Show fixes for:</label>
        <select id={selectId} value={platform} onChange={event => { setError(""); setPlatform(event.target.value as Platform); }}
          className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-slate-100">
          {Object.entries(platformNames).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </div>
      <p className="mt-2 text-sm text-slate-300" role="status">
        {loading ? `Generating fixes for ${platformNames[platform]}…` : ""}
      </p>
      {error && (
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
          <p role="alert" className="text-amber-200">{error}</p>
          <button className="rounded border border-slate-600 px-3 py-1" type="button" onClick={() => { setError(""); setRetry(value => value + 1); }}>Try again</button>
        </div>
      )}
      {!hasFixes && <p className="mt-3 text-sm text-slate-300">No accessibility fixes are available for this scan.</p>}
      <FixPromptActions key={platform} prompt={platform === "custom" ? prompt : checklist} checklist={platform !== "custom"}/>
      {fixes.map(fix => {
        const platformFix = stepsById.get(fix.id);
        const code = (
          <>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs">{fix.snippet}</pre>
            <p className="mt-2 whitespace-pre-wrap text-sm">{fix.fix}</p>
          </>
        );
        return (
          <article key={fix.id} className="mt-5 border-t border-slate-800 pt-4">
            <h4 className="font-semibold">{fix.problem}</h4>
            <p className="mt-1 text-sm text-slate-300">Affects: {fix.affects}</p>
            {platformFix && (
              <div className="mt-3 space-y-2">
                <h5 className="font-semibold">How to fix in {platformNames[platform]}</h5>
                <span className="inline-block rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-200">{platformFix.needsCode ? "Needs a theme/code edit" : "No code needed"}</span>
                <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-200">
                  {platformFix.steps.map((step, index) => <li key={index}>{step}</li>)}
                </ol>
              </div>
            )}
            {platform === "custom" ? code : (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer font-semibold">Show code</summary>
                {code}
              </details>
            )}
          </article>
        );
      })}
    </section>
  );
}
