import {NextResponse} from "next/server";
import createMollieClient from "@mollie/api-client";
import {getReport,patchReport} from "@/lib/store";
export async function POST(req:Request){
 try{
  const {id}=await req.json();const report=await getReport(id);if(!report)return NextResponse.json({error:"Report not found."},{status:404});
  if(!process.env.MOLLIE_API_KEY)return NextResponse.json({error:"Mollie test key is not configured."},{status:503});
  const base=(process.env.BASE_URL||new URL(req.url).origin).replace(/\/$/,"");
  const mollie=createMollieClient({apiKey:process.env.MOLLIE_API_KEY});
  const payment=await mollie.payments.create({amount:{currency:"EUR",value:"9.00"},description:"Preflight full kit",redirectUrl:`${base}/report/${id}`,...(base.startsWith("https://")?{webhookUrl:`${base}/api/mollie/webhook`}:{}),metadata:{reportId:id}});
  await patchReport(report.id,{paymentId:payment.id,paymentStatus:payment.status},{paid:false});
  return NextResponse.json({url:payment.getCheckoutUrl()});
 }catch(e:any){return NextResponse.json({error:e.message||"Could not create checkout."},{status:500});}
}
