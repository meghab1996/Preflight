import { hasOpenAI } from "@/lib/openai-failover";
﻿import { competitiveUrl } from "@/lib/competitive-url";
import { nanoid } from "nanoid";
import { discoverCompetitors, interpretCompetition } from "@/lib/competitive-ai";
import { competitiveEvidence, readCompetitivePage, websiteDomain } from "@/lib/competitive-evidence";
import { competitiveKey, competitiveRateLimit, lockCompetitive, readCompetitive, writeCompetitive } from "@/lib/competitive-store";
import { getReport, redis } from "@/lib/store";
import type { CompetitiveRun, Dashboard, SiteEvidence } from "@/lib/competitive-types";

export const runtime = "nodejs";
export const maxDuration = 120;
const sessionLifetime = 7 * 86_400;
const error = (message: string, status: number) => Response.json({ error: message }, { status });
const response = (value: unknown) => Response.json(value, { headers: { "Cache-Control": "no-store" } });
const validId = (value: unknown): value is string => typeof value === "string" && /^[\w-]{12}$/.test(value);

function showRun(run: CompetitiveRun) {
  const result: Dashboard | undefined = run.result && {
    ...run.result,
    sites: run.result.sites.map(({ screenshot, assessmentImage: _assessmentImage, ...site }) => ({
      ...site, hasScreenshot: Boolean(screenshot),
    })),
  };
  return { ...run, result };
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  const run = validId(id) ? await readCompetitive<CompetitiveRun>("run:" + id) : null;
  return run ? response(showRun(run)) : error("This comparison could not be found or has expired.", 404);
}

async function discover(body: Record<string, unknown>) {
  const id = body.reportId;
  const report = typeof id === "string" && /^[\w-]{10}$/.test(id) ? await getReport(id) : null;
  if (id && !report) return error("That Preflight report could not be found.", 404);

  let url: URL;
  try { url = competitiveUrl(report?.site.url ?? body.url); }
  catch (failure) { return error((failure as Error).message, 400); }

  const key = "discovery:" + competitiveKey(url.href);
  let discovery = await readCompetitive<Awaited<ReturnType<typeof discoverCompetitors>> & { url: string }>(key);
  if (!discovery) {
    let page;
    try { page = await readCompetitivePage(url); }
    catch (failure) {
      const message = (failure as Error).message;
      return error(/^The site|^Could not verify|^This page/.test(message) ? message : "Could not read this public website. Check its URL and access restrictions.", 422);
    }
    const found = await discoverCompetitors(page);
    discovery = { ...found, url: page.url };
    if (found.candidates.length >= 3) await writeCompetitive(key, discovery, 86_400);
  }

  const run: CompetitiveRun = { id: nanoid(12), reportId: report?.id, ...discovery };
  await writeCompetitive("run:" + run.id, run, sessionLifetime);
  return response(showRun(run));
}

async function analyze(body: Record<string, unknown>) {
  if (!validId(body.id)) return error("Choose a comparison first.", 400);
  const key = "run:" + body.id;
  let run = await readCompetitive<CompetitiveRun>(key);
  if (!run) return error("This comparison could not be found or has expired.", 404);
  if (!Array.isArray(body.urls) || body.urls.length < 1 || body.urls.length > 5) {
    return error("Approve between 1 and 5 competitor websites.", 400);
  }

  let competitors: URL[];
  try { competitors = body.urls.map(competitiveUrl); }
  catch (failure) { return error((failure as Error).message, 400); }
  const primary = competitiveUrl(run.url);
  const domains = new Set([websiteDomain(primary), ...competitors.map(websiteDomain)]);
  if (domains.size !== competitors.length + 1) return error("Use different competitor websites and exclude your own site.", 400);
  const urls = competitors.map(url => url.href);
  const sameInputs = (value: CompetitiveRun) => JSON.stringify(value.result?.urls) === JSON.stringify(urls);
  if (run.result?.interpretation && sameInputs(run)) return response(showRun(run));

  const release = await lockCompetitive(body.id);
  if (!release) return error("This comparison is already running. Please try again shortly.", 409);
  try {
    run = await readCompetitive<CompetitiveRun>(key);
    if (!run) return error("This comparison expired.", 404);
    if (run.result?.interpretation && sameInputs(run)) return response(showRun(run));
    const report = run.reportId ? await getReport(run.reportId) : null;
    const [own, ...other] = await Promise.all([
      competitiveEvidence(primary, report ?? undefined), ...competitors.map(url => competitiveEvidence(url)),
    ]);
    const visited = new Set([websiteDomain(competitiveUrl(own.url))]);
    const sites: SiteEvidence[] = [own, ...other.map(site => {
      const domain = websiteDomain(competitiveUrl(site.url));
      if (visited.has(domain)) return { ...site, facts: [], screenshot: null, assessmentImage: null,
        scores: { seo: null, performance: null, accessibility: null }, error: "This website redirects to a site already in the comparison." };
      visited.add(domain);
      return site;
    })];
    const interpretation = own.facts.length && sites.slice(1).some(site => site.facts.length)
      ? await interpretCompetition(sites, run.profile).catch(() => null) : null;
    run.result = { urls, sites, interpretation, createdAt: new Date().toISOString() };
    await writeCompetitive(key, run, sessionLifetime);
    return response(showRun(run));
  } finally {
    await release().catch(() => console.error("Could not release competitive analysis lock"));
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (body?.action !== "discover" && body?.action !== "analyze") return error("Choose a valid comparison action.", 400);
  if (!hasOpenAI()) return error("Competitive Intelligence requires an OpenAI API key on the server.", 503);
  if (process.env.VERCEL === "1" && !redis) return error("Comparison storage is unavailable.", 503);
  try {
    if (!await competitiveRateLimit(request)) {
      return Response.json({ error: "Too many comparison requests. Try again in a few minutes." }, { status: 429, headers: { "Retry-After": "600" } });
    }
    return await (body.action === "discover" ? discover(body) : analyze(body));
  } catch (failure) {
    const errorStatus = (failure as { status?: number }).status;
    console.error("Competitive Intelligence failed", { status: errorStatus, action: body.action });
    return error("Competitive Intelligence could not finish the request. Please try again shortly.", 502);
  }
}
