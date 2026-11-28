"use client";

import { useState, type FormEvent } from "react";
import styles from "./landing.module.css";

export function WaitlistForm({ initialCount }: { initialCount: number }) {
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setBusy(true);
    setStatus("");
    setError("");

    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(fields),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not join the waitlist.");
      setCount(result.waitlistCount);
      setStatus("You're on the list ✓");
      form.reset();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not join the waitlist.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <form onSubmit={submit} className={styles.form}>
        <label htmlFor="waitlist-email">Email</label>
        <input id="waitlist-email" name="email" type="email" autoComplete="email" maxLength={254} required />
        <label htmlFor="waitlist-url">Website URL (optional)</label>
        <input id="waitlist-url" name="url" type="url" autoComplete="url" maxLength={2048} />
        <div hidden>
          <label htmlFor="waitlist-company">Leave this field empty</label>
          <input id="waitlist-company" name="company" tabIndex={-1} autoComplete="off" />
        </div>
        <button type="submit" className={styles.primary} disabled={busy}>
          {busy ? "Joining…" : "Join the waitlist"}
        </button>
        <p aria-live="polite">{status}</p>
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </form>
      <p className={styles.note}>{count} people on the waitlist</p>
    </div>
  );
}
