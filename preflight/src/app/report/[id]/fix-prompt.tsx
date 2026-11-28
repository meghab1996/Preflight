"use client";

import { useState } from "react";

export default function FixPromptActions({ prompt, checklist = false }: { prompt: string; checklist?: boolean }) {
  const [status, setStatus] = useState("");
  if (!prompt) return null;

  async function copy() {
    setStatus("");
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus(checklist ? "Checklist copied" : "Copied — paste it into Codex");
    } catch {
      setStatus("Couldn’t copy the text. Download it instead.");
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([prompt], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = checklist ? "fix-checklist.md" : "fix-prompt.md";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const buttonClass = "rounded-xl border border-slate-600 px-4 py-2 text-sm font-semibold hover:bg-slate-800";
  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-3">
        <button type="button" className={buttonClass} onClick={copy}>{checklist ? "Copy fix checklist" : "Copy fix prompt for Codex"}</button>
        <button type="button" className={buttonClass} onClick={download}>{checklist ? "Download fix-checklist.md" : "Download fix-prompt.md"}</button>
      </div>
      <p className="mt-2 text-sm text-slate-300" aria-live="polite">{status}</p>
    </div>
  );
}
