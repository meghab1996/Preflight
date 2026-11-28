import createMollieClient from "@mollie/api-client";
import { getReport, patchReport } from "./store";
import { writePaid } from "./ai";
import type { Report } from "./types";

async function unlockReport(report: Report, paymentId: string) {
  let current = await patchReport(report.id, { paid: true, paymentId, paymentStatus: "paid" }, { paid: false });
  if (!current) return getReport(report.id);

  while (current && !current.kit) {
    const kit = await writePaid(current);
    const updated = await patchReport(current.id, { kit }, {
      scannedAt: current.scannedAt ?? current.createdAt,
      hasKit: false,
    });
    if (updated) return updated;
    current = await getReport(report.id);
  }
  return current;
}

export async function syncPayment(id: string) {
  const report = await getReport(id);
  if (!report?.paymentId || !process.env.MOLLIE_API_KEY) return report;

  const mollie = createMollieClient({ apiKey: process.env.MOLLIE_API_KEY });
  const payment = await mollie.payments.get(report.paymentId);
  if (payment.status === "paid") return unlockReport(report, payment.id);

  return await patchReport(id, { paymentStatus: payment.status }, { paid: false }) ?? await getReport(id);
}

export async function markPaidFromWebhook(paymentId: string) {
  if (!process.env.MOLLIE_API_KEY) return;

  const mollie = createMollieClient({ apiKey: process.env.MOLLIE_API_KEY });
  const payment = await mollie.payments.get(paymentId);
  if (payment.status !== "paid") return;

  const reportId = payment.metadata as { reportId?: string } | null;
  if (!reportId?.reportId) return;

  const report = await getReport(reportId.reportId);
  if (report) await unlockReport(report, paymentId);
}
