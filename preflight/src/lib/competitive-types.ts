export type Candidate = {
  name: string; url: string; description: string; relevance: string; similarity: string; source: string;
};
export type MarketProfile = {
  category: string; product: string; audience: string; value: string; businessModel: string; geography: string;
};
export type Fact = { id: string; label: string; value: string };
export type MeasuredScores = { seo: number | null; performance: number | null; accessibility: number | null };
export type SiteEvidence = {
  url: string; name: string; scores: MeasuredScores; facts: Fact[];
  screenshot: string | null; assessmentImage: string | null; error?: string;
};
export type Assessment = {
  site: number; ux: string; messaging: string; conversion: string; evidence: string[];
};
export type Observation = { kind: "Advantage" | "Gap" | "Opportunity"; text: string; evidence: string[] };
export type Recommendation = {
  title: string; category: string; priority: "High" | "Medium" | "Low"; effort: "Small" | "Medium" | "Large";
  competitor: string; current: string; why: string; improvement: string; example: string; evidence: string[];
};
export type Interpretation = { assessments: Assessment[]; observations: Observation[]; recommendations: Recommendation[] };
export type CompetitiveRun = {
  id: string; url: string; reportId?: string; profile: MarketProfile; candidates: Candidate[];
  result?: { sites: SiteEvidence[]; interpretation: Interpretation | null; createdAt: string; urls: string[] };
};
export type DashboardSite = Omit<SiteEvidence, "screenshot" | "assessmentImage"> & { hasScreenshot: boolean };
export type Dashboard = Omit<NonNullable<CompetitiveRun["result"]>, "sites"> & { sites: DashboardSite[] };
