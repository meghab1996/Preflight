import type { SiteHealth } from "./health-types";

export type MonitoringView = {
  active: boolean;
  expiresAt: string | null;
  history: Pick<SiteHealth, "checkedAt" | "uptime" | "responseTime">[];
};
