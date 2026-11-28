export type Tone = "Professional" | "Friendly" | "Bold";
export type SiteData = {
  url: string; title: string; description: string; ogTitle: string; ogDescription: string;
  ogImage: string; twitterCard: string; h1: string; h2s: string[]; text: string;
};
export type AuditItem = { id: string; title: string; description: string; score: number | null; weight: number; elements: number; snippet: string };
export type Report = {
  id: string; createdAt: string; tone: Tone; site: SiteData; language: string;
  scores: { accessibility: number | null; seo: number | null; performance: number | null; bestPractices: number | null; social: number; overall: number | null };
  audits: AuditItem[]; psiAvailable: boolean; psiMessage?: string; linkedin: string;
  productDescription?: string; paymentId?: string; paid: boolean; paymentStatus?: string;
  kit?: { linkedin: string; xThread: string[]; tagline: string; description: string; hooks: string[]; fixes: { id: string; problem: string; affects: string; snippet: string; fix: string }[] };
};
