import createMollieClient from "@mollie/api-client";
import {getReport,saveReport} from "./store";
import {writePaid} from "./ai";
export async function syncPayment(id:string){
 const report=await getReport(id);if(!report||!report.paymentId||!process.env.MOLLIE_API_KEY)return report;
 const mollie=createMollieClient({apiKey:process.env.MOLLIE_API_KEY});
 const payment=await mollie.payments.get(report.paymentId);
 report.paymentStatus=payment.status;
 if(payment.status==="paid"&&!report.paid){
  report.paid=true;await saveReport(report);
  try{report.kit=await writePaid(report);}catch(e){report.paid=true;report.paymentStatus="paid";report.kit=undefined;await saveReport(report);throw e;}
 }
 await saveReport(report);return report;
}
export async function markPaidFromWebhook(paymentId:string){
 if(!process.env.MOLLIE_API_KEY)return;
 const mollie=createMollieClient({apiKey:process.env.MOLLIE_API_KEY});const payment=await mollie.payments.get(paymentId);
 if(payment.status!=="paid")return;
 const reportId=(payment.metadata as any)?.reportId;if(!reportId)return;
 const report=await getReport(reportId);if(!report)return;
 report.paymentId=paymentId;report.paymentStatus="paid";
 if(!report.paid){report.paid=true;await saveReport(report);report.kit=await writePaid(report);}
 await saveReport(report);
}
