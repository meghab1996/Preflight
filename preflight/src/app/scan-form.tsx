"use client";

import { useState, type FormEvent } from "react";
import styles from "./landing.module.css";

export function ScanForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const fields = new FormData(event.currentTarget);
    setError("");
    setBusy(true);

    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: String(fields.get("url") ?? "").trim(), tone: fields.get("tone") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Scan failed");
      window.location.assign(`/report/${result.id}`);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className={styles.heroForm} id="scan">
      <label htmlFor="url" className="sr-only">Your product URL</label>
      <div className={styles.searchField}>
        <span className={styles.searchIcon} aria-hidden="true"/>
        <input id="url" name="url" type="text" inputMode="url" autoCapitalize="none" spellCheck={false} required placeholder="Enter your website URL"/>
        <button type="submit" aria-label="Run preflight" disabled={busy}><span aria-hidden="true">→</span></button>
      </div>
      <div className={styles.tone}>
        <label htmlFor="tone">Writing tone</label>
        <select id="tone" name="tone" defaultValue="Friendly">
          <option>Professional</option>
          <option>Friendly</option>
          <option>Bold</option>
        </select>
      </div>
      {busy && <p role="status">Scanning your site and preparing your report…</p>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </form>
  );
}
