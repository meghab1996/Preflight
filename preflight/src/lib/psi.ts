import type { AuditItem } from "./types";
import { buildInspection, imageData, type LighthouseResult } from "./inspection";
import type { InspectionMode } from "./inspection-types";

export async function runPsi(url: string, mode: InspectionMode = "mobile") {
  const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  endpoint.searchParams.set("url", url);
  endpoint.searchParams.set("strategy", mode);
  for (const category of ["ACCESSIBILITY", "SEO", "PERFORMANCE", "BEST_PRACTICES"]) {
    endpoint.searchParams.append("category", category);
  }
  const primary = process.env.PSI_API_KEY?.trim();
  const backup = process.env.PSI_BACKUP_API_KEY?.trim();
  const hasBackup = Boolean(backup && backup !== primary);

  async function request(key: string | undefined, timeout: number) {
    if (key) endpoint.searchParams.set("key", key);
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(timeout), cache: "no-store" });
    if (!response.ok) throw new Error(`PageSpeed Insights returned ${response.status}`);
    return response.json();
  }

  const payload = await request(primary || backup, primary && hasBackup ? 35_000 : 50_000).catch(error => {
    if (primary && hasBackup) return request(backup, 35_000);
    throw error;
  });
  const result: LighthouseResult | undefined = payload.lighthouseResult;
  if (!result?.categories || !result.audits) throw new Error("PageSpeed Insights returned no audit results.");

  function score(category: string) {
    const value = result!.categories[category]?.score;
    return typeof value === "number" ? Math.round(value * 100) : null;
  }

  const audits: AuditItem[] = (result.categories.accessibility?.auditRefs ?? []).flatMap(ref => {
    const audit = result.audits[ref.id];
    if (!audit) return [];
    const items = (audit.details?.items ?? []) as { node?: { selector?: string; snippet?: string } }[];
    const nodes = items.flatMap(item => item.node ? [{ selector: item.node.selector, snippet: item.node.snippet }] : []);
    return [{
      id: ref.id, title: audit.title || ref.id, description: audit.description || "",
      score: typeof audit.score === "number" ? audit.score : null, weight: ref.weight ?? 0,
      elements: items.length, snippet: items.slice(0, 2).map(item => item.node?.snippet).filter(Boolean).join("\n"), nodes,
    }];
  }).sort((a, b) => b.weight - a.weight);

  return {
    screenshot: imageData(result.audits["final-screenshot"]?.details?.data),
    inspection: buildInspection(result),
    labMetrics: Object.fromEntries([
      "first-contentful-paint", "largest-contentful-paint", "total-blocking-time",
      "speed-index", "unused-javascript", "unused-css-rules", "image-delivery-insight", "render-blocking-insight",
    ].flatMap(id => {
      const audit = result.audits[id];
      return audit?.title && audit.displayValue ? [[audit.title, audit.displayValue]] : [];
    })),
    coreVitals: Object.fromEntries([
      ["LCP", "LARGEST_CONTENTFUL_PAINT_MS"], ["INP", "INTERACTION_TO_NEXT_PAINT"],
      ["CLS", "CUMULATIVE_LAYOUT_SHIFT_SCORE"],
    ].flatMap(([name, key]) => {
      const value: unknown = payload.loadingExperience?.metrics?.[key]?.percentile;
      return typeof value === "number" && Number.isFinite(value)
        ? [[name, name === "CLS" ? (value / 100).toFixed(2) : `${value} ms`]]
        : [];
    })),
    accessibility: score("accessibility"), seo: score("seo"), performance: score("performance"),
    bestPractices: score("best-practices"), audits,
  };
}
