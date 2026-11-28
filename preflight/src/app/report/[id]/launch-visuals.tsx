"use client";

import { useState } from "react";
import { visualEntries, visualFilename, visualPath } from "@/lib/visuals";

export default function LaunchVisuals({ id, siteName }: { id: string; siteName: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function downloadAll() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      await Promise.all(visualEntries.map(async ([type]) => {
        const response = await fetch(visualPath(id, type));
        if (!response.ok || !response.headers.get("Content-Type")?.startsWith("image/png")) {
          throw new Error("Could not download every image. Try again or download them individually.");
        }
        zip.file(visualFilename(siteName, type + ".png"), await response.arrayBuffer());
      }));
      const url = URL.createObjectURL(await zip.generateAsync({ type: "blob" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = visualFilename(siteName, "launch-visuals.zip");
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not create the ZIP.");
    } finally {
      setBusy(false);
    }
  }

  const buttonClass = "inline-block rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800";
  return (
    <section aria-labelledby="launch-visuals-title" className="space-y-4 rounded-xl border border-slate-700 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="launch-visuals-title" className="text-xl font-bold">Launch visuals</h3>
        <button type="button" disabled={busy} onClick={downloadAll} className={buttonClass}>
          {busy ? "Preparing ZIP…" : "Download all (.zip)"}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <p className="text-sm text-slate-300">Upload the gallery images in order 1–3 on Product Hunt.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visualEntries.map(([type, { width, height, label, alt }]) => (
          <figure key={type} className="flex flex-col gap-3 rounded-lg border border-slate-700 p-3">
            <img
              src={visualPath(id, type)}
              alt={`${siteName}: ${alt}`}
              width={width}
              height={height}
              loading="lazy"
              className={type === "ph-thumbnail" ? "mx-auto h-auto max-w-full rounded-md" : "h-auto w-full rounded-md"}
            />
            <figcaption className="mt-auto text-sm">{label} · {width}×{height}</figcaption>
            <a className={buttonClass} href={`${visualPath(id, type)}?download=1`} aria-label={`Download PNG for ${label}`}>Download PNG</a>
          </figure>
        ))}
      </div>
    </section>
  );
}
