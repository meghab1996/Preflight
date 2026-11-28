"use client";

import { useState } from "react";

const controlClass = "inline-block rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800";

export function XShareLink({ text, label = "Share on X" }: { text: string; label?: string }) {
  return (
    <a className={controlClass} href={`https://x.com/intent/post?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}

export function PostShareActions({ text, productUrl, xText = text }: { text: string; productUrl: string; xText?: string }) {
  const [status, setStatus] = useState("");
  const [showLinkedInLink, setShowLinkedInLink] = useState(false);
  const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(productUrl)}`;

  async function shareOnLinkedIn() {
    setStatus("");
    setShowLinkedInLink(false);

    // Reserve the tab during the click so browsers allow navigation after the clipboard write.
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    try {
      await navigator.clipboard.writeText(text);
      if (tab && !tab.closed) {
        tab.location.replace(linkedInUrl);
      } else {
        setShowLinkedInLink(true);
      }
      setStatus("Post copied — paste it into LinkedIn");
    } catch {
      tab?.close();
      setStatus("Couldn’t copy the post. Copy it manually before sharing.");
      setShowLinkedInLink(true);
    }
  }

  if (!text) return null;

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {xText && <XShareLink text={xText} />}
        <button type="button" className={controlClass} onClick={shareOnLinkedIn}>Share on LinkedIn</button>
      </div>
      <p className="text-sm text-slate-300" aria-live="polite">{status}</p>
      {showLinkedInLink && <a className="text-sm text-cyan-300 underline" href={linkedInUrl} target="_blank" rel="noopener noreferrer">Open LinkedIn</a>}
    </div>
  );
}
