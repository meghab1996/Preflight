export type SiteHealth = {
  checkedAt: string;
  uptime: { status: "Up" | "Down"; httpStatus: number | null };
  responseTime: { status: "Fast" | "OK" | "Slow" | "Unavailable"; ms: number | null; overloaded: boolean };
  ssl: {
    status: "Valid" | "Expiring soon" | "Critical" | "Expired" | "Invalid" | "Skipped";
    issuer?: string;
    validTo?: string;
    daysRemaining?: number;
    authorized?: boolean;
    authorizationError?: string;
    message?: string;
  };
  domain: {
    status: "Valid" | "Renew soon" | "Critical" | "Managed" | "Not published" | "Unavailable";
    name?: string;
    expiresAt?: string;
    daysRemaining?: number;
    message?: string;
  };
  hosting: string;
};
