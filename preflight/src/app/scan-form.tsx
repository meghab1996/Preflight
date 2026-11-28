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
    <form onSubmit={submit} className={styles.form}>
      <label htmlFor="url">Your product URL</label>
      <input id="url" name="url" type="text" inputMode="url" autoCapitalize="none" spellCheck={false} required placeholder="yourproduct.com" />
      <label htmlFor="tone">Writing tone</label>
      <select id="tone" name="tone" defaultValue="Friendly">
        <option>Professional</option>
        <option>Friendly</option>
        <option>Bold</option>
      </select>
      <button className={styles.primary} disabled={busy}>Run preflight ↗</button>
      {busy && <p role="status">Scanning your site and preparing your report…</p>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </form>
  );
}
