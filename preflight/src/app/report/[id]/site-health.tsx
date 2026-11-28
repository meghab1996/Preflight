"use client";

import { useState, type ReactNode } from "react";
import MonitoringAlerts from "./monitoring-alerts";
import type { SiteHealth } from "@/lib/health-types";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const timestampFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

function HealthCard({ title, status, icon, advice, children }: {
  title: string; status: string; icon: string; advice?: string; children?: ReactNode;
}) {
  return (
    <article className="rounded-xl border border-slate-700 p-4">
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-2 font-bold"><span aria-hidden="true">{icon} </span>{status}</p>
      <div className="mt-2 space-y-1 break-words text-sm text-slate-300">{children}</div>
      {advice && <p className="mt-2 text-sm text-amber-200">{advice}</p>}
    </article>
  );
}

export default function SiteHealthSection({ id, initialHealth, paid }: { id: string; initialHealth?: SiteHealth; paid: boolean }) {
  const [health, setHealth] = useState(initialHealth);
  const [busy, setBusy] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [error, setError] = useState("");

  async function checkNow() {
    if (busy) return;
    setBusy(true);
    setAnnouncement("Checking site health…");
    setError("");
    try {
      const response = await fetch("/api/health", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const result = await response.json();
      if (!response.ok || !result.health) throw new Error(result.error || "Could not check site health.");
      const next: SiteHealth = result.health;
      setHealth(next);
      setAnnouncement(`Health check complete. Site ${next.uptime.status}. Response time ${next.responseTime.status}. SSL ${next.ssl.status}. Domain ${next.domain.status}. Hosting ${next.hosting}.`);
    } catch (error) {
      setAnnouncement("");
      setError(error instanceof Error ? error.message : "Could not check site health.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8" aria-labelledby="site-health-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="site-health-heading" className="text-2xl font-bold">Site health</h2>
        <button type="button" disabled={busy} onClick={checkNow} className="rounded-xl border border-slate-600 px-4 py-2 font-semibold hover:bg-slate-800 disabled:opacity-70">
          {busy ? "Checking…" : "Check now"}
        </button>
      </div>
      <p aria-live="polite" className="sr-only">{announcement}</p>
      {error && <p role="alert" className="mt-3 text-sm text-amber-200">{error}</p>}
      {health ? (
        <>
          <p className="mt-2 text-sm text-slate-400">Last checked <time dateTime={health.checkedAt}>{timestampFormat.format(new Date(health.checkedAt))} UTC</time></p>
          <HealthCards health={health}/>
        </>
      ) : <p className="mt-3 text-sm text-slate-300">{busy ? "Checking availability, timing, SSL, domain and hosting…" : "No health check has been run for this report."}</p>}
      {paid && <MonitoringAlerts id={id}/>}
    </section>
  );
}

function HealthCards({ health }: { health: SiteHealth }) {
  const { uptime, responseTime, ssl, domain, hosting } = health;
  const sslWarning = !["Valid", "Skipped"].includes(ssl.status);
  const domainWarning = domain.status === "Critical" || domain.status === "Renew soon";
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <HealthCard title="Uptime" status={uptime.status} icon={uptime.status === "Up" ? "✓" : "✕"}
        advice={uptime.status === "Down" ? "Check your hosting status and server logs." : undefined}>
        <p>{uptime.httpStatus === null ? "No HTTP response" : `HTTP ${uptime.httpStatus}`}</p>
      </HealthCard>
      <HealthCard title="Response time" status={responseTime.status} icon={responseTime.overloaded || responseTime.status === "Slow" ? "⚠" : responseTime.ms === null ? "—" : "✓"}
        advice={responseTime.overloaded ? "Check capacity and rate-limit settings." : responseTime.status === "Slow" ? "Check server timing and caching." : undefined}>
        <p>{responseTime.ms === null ? "No response time" : `${responseTime.ms} ms`}</p>
        {responseTime.overloaded && <p className="font-semibold">Server overloaded or rate limiting</p>}
        <p>Measured from outside — server CPU/memory needs a hosting integration.</p>
      </HealthCard>
      <HealthCard title="SSL certificate" status={ssl.status} icon={sslWarning ? "⚠" : ssl.status === "Skipped" ? "—" : "✓"}
        advice={sslWarning ? "Review the certificate and renewal settings with your host." : ssl.status === "Skipped" ? "Use HTTPS to check your site's certificate." : undefined}>
        {ssl.message && <p>{ssl.message}</p>}
        {ssl.issuer && <p>Issuer: {ssl.issuer}</p>}
        {ssl.validTo && <p>Valid until {dateFormat.format(new Date(ssl.validTo))} · {ssl.daysRemaining} days remaining</p>}
        {ssl.authorized !== undefined && <p>TLS authorization: {ssl.authorized ? "Authorized" : "Not authorized"}{ssl.authorizationError && ` (${ssl.authorizationError})`}</p>}
      </HealthCard>
      <HealthCard title="Domain" status={domain.status} icon={domainWarning ? "⚠" : domain.status === "Valid" ? "✓" : "—"}
        advice={domainWarning ? "Renew the domain with your registrar." : domain.status === "Unavailable" || domain.status === "Not published" ? "Check the expiry date in your registrar account." : undefined}>
        {domain.name && <p>{domain.name}</p>}
        {domain.message && <p>{domain.message}</p>}
        {domain.expiresAt && <p>Expires {dateFormat.format(new Date(domain.expiresAt))} · {domain.daysRemaining} days remaining</p>}
      </HealthCard>
      <HealthCard title="Hosting" status={hosting === "Unknown" ? "Unknown" : "Detected"} icon={hosting === "Unknown" ? "—" : "✓"}>
        <p>{hosting === "Unknown" ? "No hosting provider identified from the response headers." : hosting}</p>
      </HealthCard>
    </div>
  );
}
