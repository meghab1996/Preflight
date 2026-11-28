import { writePlatformFixes } from "@/lib/ai";
import { isEditorPlatform } from "@/lib/platforms";
import { acquirePlatformFixJob, getReport, patchReport } from "@/lib/store";

export const maxDuration = 120;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const id = body?.id;
  const platform = body?.platform;
  const scannedAt = body?.scannedAt;
  if (typeof id !== "string" || !/^[\w-]{10}$/.test(id) || !isEditorPlatform(platform) || typeof scannedAt !== "string") {
    return Response.json({ error: "A report and supported platform are required." }, { status: 400 });
  }

  let release: (() => Promise<void>) | null = null;
  try {
    const report = await getReport(id);
    if (!report) return Response.json({ error: "Report not found." }, { status: 404 });
    if (!report.paid || !report.kit) return Response.json({ error: "Unlock the full kit to get platform fixes." }, { status: 402 });
    if (scannedAt !== (report.scannedAt ?? report.createdAt)) {
      return Response.json({ error: "This report was updated. Reload to see the latest fixes." }, { status: 409 });
    }

    const cached = report.platformFixes?.[platform];
    if (cached) return Response.json({ fixes: cached });

    release = await acquirePlatformFixJob(id, scannedAt, platform);
    if (!release) return Response.json({ pending: true }, { status: 202 });

    // A previous request may have finished between the first read and lock acquisition.
    const current = await getReport(id);
    if (!current?.paid || !current.kit || (current.scannedAt ?? current.createdAt) !== scannedAt) {
      return Response.json({ error: "This report was updated. Reload to see the latest fixes." }, { status: 409 });
    }
    const existing = current.platformFixes?.[platform];
    if (existing) return Response.json({ fixes: existing });

    const fixes = await writePlatformFixes(current, platform);
    const updated = await patchReport(id, { platformFixes: { [platform]: fixes } }, { scannedAt, paid: true, hasKit: true });
    if (!updated) return Response.json({ error: "This report was updated. Reload to see the latest fixes." }, { status: 409 });
    return Response.json({ fixes });
  } catch {
    return Response.json({ error: "Could not generate platform fixes. Please try again." }, { status: 502 });
  } finally {
    await release?.().catch(error => console.error("Could not release platform fix job", error));
  }
}
