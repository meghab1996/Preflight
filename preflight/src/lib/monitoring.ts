import type { SiteHealth } from "./health-types";
import type { MonitoringView } from "./monitoring-types";
import { redis } from "./store";
import { getSiteName } from "./visuals";
import type { Report } from "./types";

const day = 86_400_000;
type AlertType = "down" | "slow" | "ssl" | "domain" | "downRecovered" | "slowRecovered";
type Monitor = {
  url: string;
  webhook: string;
  active: boolean;
  createdAt: string;
  expiresAt: string;
  lastStatus: { downFailures: number; downNotified: boolean; slowNotified: boolean; checkedAt?: string; checks?: SiteHealth };
  lastAlertAt: Partial<Record<AlertType, string>>;
};

const monitorKey = (id: string) => `monitor:${id}`;
const historyKey = (id: string) => `monitor:${id}:history`;

export function parseAlertWebhook(value: unknown): URL | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  const input = value.trim();
  if (!input.startsWith("https://hooks.slack.com/") && !input.startsWith("https://discord.com/api/webhooks/")) return null;
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return null;
    if (url.hostname === "hooks.slack.com" && url.pathname.length > 1) return url;
    if (url.hostname === "discord.com" && url.pathname.startsWith("/api/webhooks/") && url.pathname.length > "/api/webhooks/".length) return url;
  } catch {
    return null;
  }
  return null;
}

export function alertMessage(report: Report, problem: string, details: string, recovered = false) {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  const base = process.env.BASE_URL || (host ? `https://${host}` : "http://localhost:3000");
  const url = new URL(`/report/${encodeURIComponent(report.id)}`, base);
  const siteName = getSiteName(report.site).replace(/[<>@]/g, "").replace(/\s+/g, " ").slice(0, 120);
  return `${recovered ? "✅ Recovered" : "🚨"} ${siteName}: ${problem} — ${details}. Report: ${url.href}`;
}

export async function sendMonitoringAlert(webhook: string, message: string) {
  const url = parseAlertWebhook(webhook);
  if (!url) throw new Error("Invalid webhook.");
  const body = url.hostname === "discord.com" ? { content: message } : { text: message };
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  await response.body?.cancel();
  if (!response.ok) throw new Error("Webhook delivery failed.");
}

export function monitoringAvailable() {
  return Boolean(redis);
}

export async function getMonitor(id: string) {
  return await redis?.get<Monitor>(monitorKey(id)) ?? null;
}

export async function getMonitoringView(id: string): Promise<MonitoringView> {
  const monitor = await getMonitor(id);
  const history = await redis?.lrange<SiteHealth>(historyKey(id), 0, 29) ?? [];
  return {
    active: Boolean(monitor?.active && Date.parse(monitor.expiresAt) > Date.now()),
    expiresAt: monitor?.expiresAt ?? null,
    history: history.map(({ checkedAt, uptime, responseTime }) => ({ checkedAt, uptime, responseTime })),
  };
}

export async function lockMonitor(id: string) {
  if (!redis) return null;
  const key = `monitor:${id}:lock`;
  const token = crypto.randomUUID();
  const acquired = await redis.set(key, token, { nx: true, ex: 65 });
  if (!acquired) return null;
  return async () => {
    await redis!.eval(`
      if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) end
      return 0
    `, [key], [token]);
  };
}

export async function claimTestAlert(id: string) {
  return Boolean(await redis?.set(`monitor:${id}:test`, "1", { nx: true, ex: 20 }));
}

export async function saveMonitoringSettings(report: Report, webhook: string | null) {
  if (!redis) throw new Error("Monitoring storage is unavailable.");
  const current = await getMonitor(report.id);
  if (!current && !webhook) return;
  const now = Date.now();
  const monitor: Monitor = current ?? {
    url: report.site.url,
    webhook: "",
    active: false,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 30 * day).toISOString(),
    lastStatus: { downFailures: 0, downNotified: false, slowNotified: false },
    lastAlertAt: {},
  };
  if (webhook && Date.parse(monitor.expiresAt) <= now) return false;
  monitor.active = Boolean(webhook);
  if (webhook) monitor.webhook = webhook;
  const transaction = redis.multi();
  transaction.set(monitorKey(report.id), monitor);
  if (monitor.active) transaction.sadd("monitors", report.id);
  else transaction.srem("monitors", report.id);
  await transaction.exec();
  return true;
}

export async function listMonitorIds() {
  return await redis?.smembers<string[]>("monitors") ?? [];
}

export async function recordMonitorCheck(id: string, monitor: Monitor, health: SiteHealth) {
  if (!redis) throw new Error("Monitoring storage is unavailable.");
  const transaction = redis.multi();
  transaction.set(monitorKey(id), monitor);
  transaction.lpush(historyKey(id), health);
  transaction.ltrim(historyKey(id), 0, 29);
  await transaction.exec();
}

export async function updateMonitoringAlerts(report: Report, monitor: Monitor, health: SiteHealth) {
  const previous = monitor.lastStatus;
  const status = { ...previous, checks: health, checkedAt: health.checkedAt };
  monitor.lastStatus = status;
  const now = Date.parse(health.checkedAt);

  async function alert(type: AlertType, problem: string, details: string, recovered = false) {
    const last = monitor.lastAlertAt[type];
    if (last && now - Date.parse(last) < day) return false;
    try {
      await sendMonitoringAlert(monitor.webhook, alertMessage(report, problem, details, recovered));
      monitor.lastAlertAt[type] = health.checkedAt;
      return true;
    } catch {
      // Keep the incident eligible for the next check without logging the webhook URL.
      return false;
    }
  }

  async function uptime() {
    if (health.uptime.status === "Down") {
      status.downFailures++;
      if (status.downFailures >= 2 && await alert("down", "Site is down", health.uptime.httpStatus === null ? "No HTTP response" : `HTTP ${health.uptime.httpStatus}`)) {
        status.downNotified = true;
      }
    } else {
      status.downFailures = 0;
      if (status.downNotified && await alert("downRecovered", "Site is back up", `HTTP ${health.uptime.httpStatus}`, true)) status.downNotified = false;
    }
  }

  async function timing() {
    const ms = health.responseTime.ms;
    if (ms === null) return;
    if (ms > 3000) {
      if (await alert("slow", "Site response is slow", `${ms} ms`)) status.slowNotified = true;
    } else if (health.uptime.status === "Up" && status.slowNotified &&
      await alert("slowRecovered", "Response time recovered", `${ms} ms`, true)) {
      status.slowNotified = false;
    }
  }

  const ssl = health.ssl;
  const domainDays = health.domain.daysRemaining;
  const sslProblem = ssl.status === "Invalid" ? "SSL certificate is invalid" : ssl.status === "Expired" ? "SSL certificate has expired" : "SSL certificate expires soon";
  await Promise.all([
    uptime(),
    timing(),
    ssl.status === "Invalid" || ssl.status === "Expired" || (ssl.daysRemaining !== undefined && ssl.daysRemaining <= 14)
      ? alert("ssl", sslProblem, ssl.daysRemaining === undefined ? "Certificate verification failed" : `${ssl.daysRemaining} days remaining`)
      : undefined,
    domainDays !== undefined && domainDays <= 30 ? alert("domain", "Domain expiry is approaching", `${domainDays} days remaining`) : undefined,
  ]);
}
