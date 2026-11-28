export type InspectionMode = "desktop" | "mobile";
export type IssueCategory = "accessibility" | "seo" | "performance" | "ux";
export type IssueSeverity = "critical" | "high" | "medium" | "low";
export type IssueRect = { left: number; top: number; width: number; height: number };
export type InspectionElement = { selector?: string; snippet?: string; explanation?: string; rect?: IssueRect };

export type InspectionIssue = {
  id: string;
  title: string;
  description: string;
  category: IssueCategory;
  severity: IssueSeverity;
  elements: InspectionElement[];
  guidance?: string;
};

export type InspectionCapture = {
  image: { data: string; width: number; height: number; fullPage: boolean } | null;
  issues: InspectionIssue[];
};

export type VisualInspection = Record<InspectionMode, InspectionCapture | null>;
