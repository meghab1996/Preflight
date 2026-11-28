import { checkSiteHealth } from "@/lib/health";
import { getMonitor, listMonitorIds, lockMonitor, recordMonitorCheck, updateMonitoringAlerts } from "@/lib/monitoring";
import { getReport, redis } from "@/lib/store";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

async function runMonitor(id: string, date: string) {
  const release = await lockMonitor(id);
  if (!release) return false;
  try {
    const monitor = await getMonitor(id);
    const report = await getReport(id);
    if (!report?.paid || !monitor?.active || Date.parse(monitor.expiresAt) <= Date.now()) {
      await redis?.srem("monitors", id);
      return false;
    }
    if (monitor.lastStatus.checkedAt?.slice(0, 10) === date) return false;
    const health = await checkSiteHealth(monitor.url);
    await updateMonitoringAlerts(report, monitor, health);
    await recordMonitorCheck(id, monitor, health);
    return true;
  } finally {
    await release().catch(() => console.error("Could not release monitoring lock"));
  }
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("Authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!redis) return Response.json({ error: "Monitoring storage is unavailable." }, { status: 503 });

  const date = new Date().toISOString().slice(0, 10);
  const ids = await listMonitorIds();
  let checked = 0;
  let failed = 0;
  for (let index = 0; index < ids.length; index += 8) {
    const results = await Promise.allSettled(ids.slice(index, index + 8).map(id => runMonitor(id, date)));
    for (const result of results) {
      if (result.status === "rejected") failed++;
      else if (result.value) checked++;
    }
  }
  return Response.json({ checked, failed }, { headers: { "Cache-Control": "no-store" } });
}
