import { checkSiteHealth } from "@/lib/health";
import { acquireHealthCheck, getReport, patchReport } from "@/lib/store";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const id = body?.id;
  if (typeof id !== "string" || !/^[\w-]{10}$/.test(id)) {
    return Response.json({ error: "A valid report ID is required." }, { status: 400 });
  }

  let release: (() => Promise<void>) | null = null;
  try {
    const report = await getReport(id);
    if (!report) return Response.json({ error: "Report not found." }, { status: 404 });

    release = await acquireHealthCheck(id);
    if (!release) {
      return Response.json(
        { error: "A health check is running or was started in the last 20 seconds." },
        { status: 429, headers: { "Retry-After": "20" } },
      );
    }

    const health = await checkSiteHealth(report.site.url);
    const updated = await patchReport(id, { health });
    if (!updated) return Response.json({ error: "Report not found." }, { status: 404 });
    return Response.json({ health });
  } catch {
    return Response.json({ error: "Could not check site health. Please try again." }, { status: 502 });
  } finally {
    await release?.().catch(error => console.error("Could not release health check lock", error));
  }
}
