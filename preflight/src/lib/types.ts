import type { VisualInspection } from "./inspection-types";
import type { SiteHealth } from "./health-types";
import type { Platform, PlatformFixes } from "./platforms";
import type { VisualCopy } from "./visuals";

export type Tone = "Professional" | "Friendly" | "Bold";
export type SiteData = {
  url: string; title: string; description: string; ogTitle: string; ogDescription: string;
  siteName?: string; brandColor?: string;
  ogImage: string; twitterCard: string; h1: string; h2s: string[]; text: string;
};
export type AuditItem = { id: string; title: string; description: string; score: number | null; weight: number; elements: number; snippet: string; nodes?: { selector?: string; snippet?: string }[] };
export type Report = {
  id: string; createdAt: string; tone: Tone; site: SiteData; language: string;
  scores: { accessibility: number | null; seo: number | null; performance: number | null; bestPractices: number | null; social: number; overall: number | null };
  revision?: string;
  health?: SiteHealth;
  detectedPlatform?: Platform;
  platformFixes?: PlatformFixes;
  screenshot?: string | null;
  visualInspection?: VisualInspection;
  labMetrics?: Record<string, string>;
  coreVitals?: Record<string, string>;
  scannedAt?: string;
  previousScannedAt?: string;
  previousScores?: Omit<Report["scores"], "bestPractices">;
  audits: AuditItem[]; psiAvailable: boolean; psiMessage?: string; linkedin: string; linkedinSample?: boolean;
  productDescription?: string; paymentId?: string; paid: boolean; paymentStatus?: string;
  kit?: Partial<VisualCopy> & { linkedin: string; xThread: string[]; tagline: string; description: string; productHuntFirstComment?: string; hooks: string[]; fixes: { id: string; problem: string; affects: string; snippet: string; fix: string; why?: string }[] };
};
