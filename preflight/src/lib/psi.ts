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
  if (process.env.PSI_API_KEY) endpoint.searchParams.set("key", process.env.PSI_API_KEY);

  const response = await fetch(endpoint, { signal: AbortSignal.timeout(50_000), cache: "no-store" });
  if (!response.ok) throw new Error(`PageSpeed Insights returned ${response.status}`);
  const result: LighthouseResult | undefined = (await response.json()).lighthouseResult;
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
    accessibility: score("accessibility"), seo: score("seo"), performance: score("performance"),
    bestPractices: score("best-practices"), audits,
  };
}
