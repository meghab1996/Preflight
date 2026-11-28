"use client";

import { useEffect, useId, useState } from "react";
import type { MonitoringView } from "@/lib/monitoring-types";

const parisDateTime = new Intl.DateTimeFormat("en", {
  timeZone: "Europe/Paris", dateStyle: "medium", timeStyle: "short",
});
const buttonClass = "rounded-lg border border-slate-600 px-3 py-2 text-sm font-semibold hover:bg-slate-800 disabled:opacity-60";

export default function MonitoringAlerts({ id }: { id: string }) {
  const field = useId();
  const [view, setView] = useState<MonitoringView>();
  const [webhook, setWebhook] = useState("");
  const [pending, setPending] = useState(true);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/monitor?id=${encodeURIComponent(id)}`, {
          cache: "no-store", signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load monitoring.");
        if (!controller.signal.aborted) setView(result);
      } catch (error) {
        if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Could not load monitoring.");
      } finally {
        if (!controller.signal.aborted) setPending(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [id]);

  async function update(action: "test" | "start" | "stop") {
    if (pending) return;
    setPending(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch("/api/monitor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, webhook, action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update monitoring.");
      if (action !== "test") {
        setView(result);
        setWebhook("");
      }
      setStatus(action === "test" ? "Test alert sent." : action === "start" ? "Monitoring started." : "Monitoring stopped.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not update monitoring.");
    } finally {
      setPending(false);
    }
  }

  const expired = Boolean(view?.expiresAt && new Date(view.expiresAt).getTime() <= Date.now());
  return (
    <section className="mt-5 space-y-3 rounded-xl border border-slate-700 p-4" aria-labelledby={`${field}-heading`}>
      <h3 id={`${field}-heading`} className="font-semibold">Monitoring &amp; alerts</h3>
      <p className="text-sm text-slate-300">30 days of monitoring included</p>
      <form className="space-y-2" onSubmit={event => { event.preventDefault(); void update(view?.active ? "stop" : "start"); }}>
        <label htmlFor={field} className="block text-sm font-semibold">Slack or Discord webhook URL</label>
        <input
          id={field}
          type="url"
          value={webhook}
          onChange={event => setWebhook(event.target.value)}
          placeholder={view?.expiresAt ? "Use saved webhook or enter a new URL" : "https://"}
          autoComplete="off"
          maxLength={2048}
          className="w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-slate-100"
        />
        <div className="flex flex-wrap gap-2">
          <button className={buttonClass} type="button" disabled={pending || (!webhook.trim() && !view?.expiresAt)} onClick={() => void update("test")}>Send test alert</button>
          <button className={buttonClass} type="submit" formNoValidate={view?.active} disabled={pending || expired || (!view?.active && !webhook.trim() && !view?.expiresAt)}>
            {view?.active ? "Stop monitoring" : "Start monitoring"}
          </button>
        </div>
      </form>
      <p aria-live="polite" className="text-sm text-slate-300">{pending ? "Working…" : status}</p>
      {error && <p role="alert" className="text-sm text-amber-200">{error}</p>}
      {expired && <p className="text-sm text-slate-300">Your 30-day monitoring period has ended.</p>}
      {view?.active && <p className="text-sm text-slate-300">Next check: daily at 08:00 Paris time (09:00 during daylight saving time).</p>}
      <h4 className="text-sm font-semibold">Last checks</h4>
      {view?.history.length ? (
        <ul className="divide-y divide-slate-800 text-sm text-slate-300">
          {view.history.slice(0, 5).map(check => (
            <li key={check.checkedAt} className="flex flex-wrap justify-between gap-2 py-2">
              <time dateTime={check.checkedAt}>{parisDateTime.format(new Date(check.checkedAt))}</time>
              <span>{check.uptime.status} · {check.responseTime.ms === null ? "No response time" : `${check.responseTime.ms} ms`}</span>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-slate-400">No scheduled checks yet.</p>}
    </section>
  );
}
