import {NextResponse} from "next/server";
import {markPaidFromWebhook} from "@/lib/payments";
export async function POST(req:Request){
 try{const form=await req.formData();const id=form.get("id");if(typeof id==="string")await markPaidFromWebhook(id);}catch(e){console.error("Mollie webhook processing error",e);}
 return new NextResponse("OK",{status:200});
}
