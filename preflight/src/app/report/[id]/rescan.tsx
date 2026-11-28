"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

const steps = ["Checking accessibility and reading your site…", "Waiting for scan results…", "Updating your report…"];

export default function RescanButton({ id }: { id: string }) {
  const router = useRouter();
  const [step, setStep] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [refreshing, startTransition] = useTransition();
  const busy = step !== null || refreshing;

  async function rescan() {
    setError("");
    setStep(0);
    const waiting = window.setTimeout(() => setStep(1), 3000);
    try {
      const response = await fetch("/api/rescan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error || "Could not re-scan this website.");
      }
      startTransition(() => router.refresh());
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not re-scan this website.");
    } finally {
      window.clearTimeout(waiting);
      setStep(null);
    }
  }

  return (
    <div>
      <button type="button" disabled={busy} onClick={rescan} className="rounded-xl border border-slate-600 px-4 py-2 font-semibold hover:bg-slate-800 disabled:opacity-70">
        Re-scan
      </button>
      <p aria-live="polite" className="mt-2 text-sm text-slate-300">{busy ? steps[refreshing ? 2 : step ?? 0] : ""}</p>
      {error && <p role="alert" className="mt-2 text-sm text-amber-200">{error}</p>}
    </div>
  );
}
