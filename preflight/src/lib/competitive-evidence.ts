import * as cheerio from "cheerio";
import robotsParser from "robots-parser";
import { getDomain } from "tldts";
import { readPublicHealthUrl, withinHealthTimeout } from "./health-network";
import { runPsi } from "./psi";
import { competitiveKey, readCompetitive, writeCompetitive } from "./competitive-store";
import type { Report } from "./types";
import type { Fact, SiteEvidence } from "./competitive-types";

const oneDay = 86_400;
const crawler = "PreflightBot";
const emptyScores = { seo: null, accessibility: null, performance: null };
const tidy = (text: string, max = 280) => text.replace(/\s+/g, " ").trim().slice(0, max);

export function competitiveUrl(input: unknown) {
  if (typeof input !== "string" || input.length > 2048) throw new Error("Enter a valid public website URL.");
  const value = input.trim();
  if (!value) throw new Error("Enter a valid public website URL.");
  let url: URL;
  try { url = new URL(value.includes("://") ? value : "https://" + value); }
  catch { throw new Error("Enter a valid public website URL."); }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) {
    throw new Error("Enter a public HTTP or HTTPS URL on a standard web port.");
  }
  url.hash = "";
  return url;
}

export function websiteDomain(url: URL) {
  return getDomain(url.hostname, { allowPrivateDomains: true }) || url.hostname.replace(/^www\./, "");
}

type PageEvidence = { url: string; name: string; facts: Fact[] };

export async function readCompetitivePage(url: URL): Promise<PageEvidence> {
  return withinHealthTimeout(12_000, async signal => {
    const robots = new Map<string, ReturnType<typeof robotsParser>>();
    const response = await readPublicHealthUrl(url, signal, true, {
      accept: "text/html, application/xhtml+xml",
      maxBytes: 2 * 1024 * 1024,
      userAgent: crawler,
      async beforeRequest(page, signal) {
        if (!robots.has(page.origin)) {
          const rulesUrl = new URL("/robots.txt", page);
          const rules = await readPublicHealthUrl(rulesUrl, signal, true, { accept: "text/plain", userAgent: crawler });
          if (rules.status !== 404 && rules.status !== 410 && (rules.status < 200 || rules.status >= 300)) {
            throw new Error("Could not verify the site's robots.txt rules.");
          }
          robots.set(page.origin, robotsParser(rulesUrl.href, rules.body ?? ""));
        }
        const rules = robots.get(page.origin)!;
        if ([crawler, "Chrome-Lighthouse", "*"].some(agent => rules.isAllowed(page.href, agent) === false)) {
          throw new Error("The site's robots.txt disallows this page.");
        }
      },
    });
    if (response.status < 200 || response.status >= 300 || !response.body ||
      !/text\/html|application\/xhtml\+xml/i.test(String(response.headers["content-type"] ?? ""))) {
      throw new Error("This page did not return accessible public HTML.");
    }

    const $ = cheerio.load(response.body);
    const facts: Fact[] = [];
    function add(id: string, label: string, value: string, max?: number) {
      const text = tidy(value, max);
      if (text) facts.push({ id, label, value: text });
    }
    const list = (selector: string, limit = 8) => [...new Set($(selector).map((_, node) =>
      tidy($(node).attr("aria-label") || $(node).text(), 85)).get().filter(Boolean))].slice(0, limit).join(" · ");
    const meta = (name: string) => $(`meta[name="${name}" i]`).first().attr("content") ?? "";

    add("title", "Page title", $("title").first().text());
    add("description", "Meta description", meta("description") || "No meta description in the fetched HTML.");
    add("hero", "Main headline", $("main h1, h1").first().text() || "No H1 in the fetched HTML.");
    add("headings", "Heading structure", $("h1,h2,h3").slice(0, 10).map((_, node) =>
      `${node.tagName.toUpperCase()} ${tidy($(node).text(), 85)}`).get().join(" · "), 550);
    add("canonical", "Canonical URL", $('link[rel="canonical" i]').first().attr("href") || "No canonical link in the fetched HTML.");
    const directives = [meta("robots"), meta("googlebot"), response.headers["x-robots-tag"]].filter(Boolean).join("; ");
    add("robots", "Indexing directives", directives || "No robots meta or X-Robots-Tag directive found in this response.");
    add("schema", "Structured data", `${$('script[type="application/ld+json"]').length} JSON-LD blocks · ${$("[itemscope]").length} microdata scopes`);
    add("navigation", "Navigation labels", list("header a, nav a"));
    add("cta", "Calls to action", list('main a, main button, [role="button"]', 50).split(" · ")
      .filter(label => /start|sign|try|book|demo|buy|get|join|download|pricing/i.test(label)).slice(0, 8).join(" · "));
    add("pricing", "Pricing links", list('a[href*="pricing" i], a[href*="plans" i]') || "No pricing link found in the fetched HTML.");
    add("trust", "Trust and testimonial text", list('blockquote, [class*="testimonial" i]', 4));
    add("forms", "Forms", `${$("form").length} forms · ${$('input:not([type="hidden"])').length} input elements in the fetched HTML`);
    add("images", "Image alt attributes", `${$("img:not([alt])").length} of ${$("img").length} HTML images have no alt attribute`);
    add("viewport", "Responsive viewport", meta("viewport") || "No viewport meta tag in the fetched HTML.");
    const address = new URL(response.url);
    const titleParts = $("title").first().text().split(/\s+[|—–-]\s+/);
    const pageTitle = titleParts[0].trim();
    const siteName = $('meta[property="og:site_name"]').first().attr("content")?.trim();
    const name = tidy(address.pathname !== "/" && titleParts.length > 1 && pageTitle.length <= 45
      ? pageTitle : siteName || pageTitle || address.hostname, 70);
    $("script,style,noscript,svg,footer,nav,header,iframe,[hidden],[aria-hidden=true]").remove();
    add("content", "Product and feature copy", $("main").first().text() || $("body").text(), 3000);
    return { url: response.url, name: name || new URL(response.url).hostname, facts };
  });
}

export async function competitiveEvidence(url: URL, report?: Report): Promise<SiteEvidence> {
  const key = "site:" + competitiveKey(url.href);
  const cached = await readCompetitive<SiteEvidence>(key);
  if (cached && !report) return cached;

  let page: PageEvidence;
  try { page = await readCompetitivePage(url); }
  catch (error) {
    const message = error instanceof Error && /^The site|^Could not verify|^This page/.test(error.message)
      ? error.message : "The page was unavailable or restricted during the public scan.";
    return { url: url.href, name: url.hostname, scores: emptyScores, facts: [], screenshot: null, assessmentImage: null, error: message };
  }

  const reuse = report?.psiAvailable && report.site.url === page.url &&
    Date.now() - Date.parse(report.scannedAt ?? report.createdAt) < oneDay * 1000 ? report : undefined;
  const psi = reuse ? null : await runPsi(page.url).catch(() => null);
  const scores = {
    seo: reuse?.scores.seo ?? psi?.seo ?? null,
    performance: reuse?.scores.performance ?? psi?.performance ?? null,
    accessibility: reuse?.scores.accessibility ?? psi?.accessibility ?? null,
  };
  const capture = reuse?.visualInspection?.mobile ?? psi?.inspection;
  const screenshot = capture?.image?.data ?? reuse?.screenshot ?? psi?.screenshot ?? null;
  const assessmentImage = reuse?.screenshot ?? psi?.screenshot ??
    (capture?.image && capture.image.height <= capture.image.width * 3 ? capture.image.data : null);
  for (const [label, value] of Object.entries(scores)) {
    if (value !== null) page.facts.push({ id: "score-" + label, label: "Lighthouse mobile " + label, value: `${value}/100` });
  }
  if (assessmentImage) page.facts.push({ id: "screenshot", label: "Lighthouse mobile screenshot", value: "Public page screenshot captured during the audit." });
  for (const [label, value] of Object.entries(reuse?.coreVitals ?? psi?.coreVitals ?? {})) {
    page.facts.push({ id: label.toLowerCase(), label: `${label} (page-level field data, p75)`, value });
  }
  Object.entries(reuse?.labMetrics ?? psi?.labMetrics ?? {}).forEach(([label, value], index) =>
    page.facts.push({ id: `lab-${index}`, label: `${label} (Lighthouse lab)`, value }));
  const issues = capture?.issues ?? [];
  for (const category of ["performance", "accessibility", "seo", "ux"] as const) {
    issues.filter(issue => issue.category === category).slice(0, 4).forEach(issue =>
      page.facts.push({ id: "audit-" + category + "-" + issue.id, label: "Lighthouse finding", value: tidy(issue.title + ". " + issue.description, 260) }));
  }
  const evidence = { ...page, scores, screenshot, assessmentImage };
  if (psi) await writeCompetitive(key, evidence, oneDay);
  return evidence;
}
