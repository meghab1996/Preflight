import {
  alertMessage, claimTestAlert, getMonitor, getMonitoringView, lockMonitor,
  monitoringAvailable, parseAlertWebhook, saveMonitoringSettings, sendMonitoringAlert,
} from "@/lib/monitoring";
import { getReport } from "@/lib/store";

export const runtime = "nodejs";

async function paidReport(id: unknown) {
  if (typeof id !== "string" || !/^[\w-]{10}$/.test(id)) return null;
  const report = await getReport(id);
  return report?.paid ? report : null;
}

function unavailable() {
  return Response.json({ error: "Monitoring storage is unavailable." }, { status: 503 });
}

export async function GET(request: Request) {
  const report = await paidReport(new URL(request.url).searchParams.get("id"));
  if (!report) return Response.json({ error: "Paid report not found." }, { status: 404 });
  if (!monitoringAvailable()) return unavailable();
  return Response.json(await getMonitoringView(report.id), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const input = await request.json().catch(() => null);
  if (!["start", "stop", "test"].includes(input?.action)) {
    return Response.json({ error: "A monitoring action is required." }, { status: 400 });
  }

  let release: (() => Promise<void>) | null = null;
  try {
    const report = await paidReport(input.id);
    if (!report) return Response.json({ error: "Paid report not found." }, { status: 404 });
    if (!monitoringAvailable()) return unavailable();

    const id = report.id;
    if (input.action !== "test") {
      release = await lockMonitor(id);
      if (!release) return Response.json({ error: "A monitoring update or check is running. Try again shortly." }, { status: 409 });
    }

    if (input.action === "stop") {
      await saveMonitoringSettings(report, null);
      return Response.json(await getMonitoringView(id));
    }

    const current = await getMonitor(id);
    const supplied = typeof input.webhook === "string" ? input.webhook.trim() : input.webhook;
    const webhook = parseAlertWebhook(supplied === "" || supplied == null ? current?.webhook : supplied);
    if (!webhook) return Response.json({ error: "Enter a valid Slack or Discord webhook URL." }, { status: 400 });

    if (input.action === "test") {
      if (!await claimTestAlert(id)) {
        return Response.json({ error: "Wait 20 seconds before sending another test alert." }, { status: 429 });
      }
      try {
        await sendMonitoringAlert(webhook.href, alertMessage(report, "Test alert", "Preflight can send alerts to this webhook"));
      } catch {
        return Response.json({ error: "The webhook did not accept the test alert. Check the URL and try again." }, { status: 502 });
      }
      return Response.json({ sent: true });
    }

    if (await saveMonitoringSettings(report, webhook.href) === false) {
      return Response.json({ error: "The included 30-day monitoring period has ended." }, { status: 409 });
    }
    return Response.json(await getMonitoringView(id));
  } catch {
    return Response.json({ error: "Could not update monitoring. Please try again." }, { status: 502 });
  } finally {
    await release?.().catch(() => console.error("Could not release monitoring lock"));
  }
}
