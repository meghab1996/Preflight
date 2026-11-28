import {NextResponse} from "next/server";
import {getReport,patchReport} from "@/lib/store";
import {writeFreeDraft} from "@/lib/ai";
export async function POST(req:Request){
 try{
  const {id,description}=await req.json();
  if(typeof description!=="string"||description.trim().length<10||description.length>1000)return NextResponse.json({error:"Please describe your product in at least 10 characters."},{status:400});
  const report=await getReport(id);if(!report)return NextResponse.json({error:"Report not found."},{status:404});
  const productDescription=description.trim();const draft=await writeFreeDraft(report.site,report.tone,productDescription);
  await patchReport(report.id,{productDescription,...draft});return NextResponse.json(draft);
 }catch(e:any){return NextResponse.json({error:e.message||"Could not write your post."},{status:500});}
}
