import { NextResponse } from "next/server";
import { writeAccessibilityFixes } from "@/lib/ai";
import { scanSite } from "@/lib/scan";
import { acquireRescan, getReport, patchReport } from "@/lib/store";

export const maxDuration = 120;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.id !== "string" || !/^[\w-]{10}$/.test(body.id)) {
    return NextResponse.json({ error: "A valid report ID is required." }, { status: 400 });
  }

  const id = body.id;
  let release: (() => Promise<void>) | null = null;
  try {
    const report = await getReport(id);
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    release = await acquireRescan(id);
    if (!release) {
      return NextResponse.json(
        { error: "A re-scan is already running or was started in the last 30 seconds. Try again shortly." },
        { status: 429, headers: { "Retry-After": "30" } },
      );
    }

    const scan = await scanSite(report.site.url);
    const scannedAt = new Date().toISOString();
    const fixesForScan = scan.psiAvailable
      ? () => writeAccessibilityFixes({ ...scan, tone: report.tone })
      : () => Promise.resolve([]);

    let current = await getReport(id);
    while (current) {
      const { overall, accessibility, seo, performance, social } = current.scores;
      const previousScannedAt = current.scannedAt ?? current.createdAt;
      const kit = current.paid && current.kit ? { fixes: await fixesForScan() } : undefined;
      const updated = await patchReport(id, {
        ...scan,
        scannedAt,
        previousScannedAt,
        previousScores: { overall, accessibility, seo, performance, social },
        kit,
      }, { scannedAt: previousScannedAt, paid: current.paid, hasKit: Boolean(current.kit) });

      if (updated) return NextResponse.json({ id });
      current = await getReport(id);
    }
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  } catch {
    return NextResponse.json({ error: "Could not re-scan this website. Please try again." }, { status: 502 });
  } finally {
    await release?.().catch(error => console.error("Could not release re-scan lock", error));
  }
}
