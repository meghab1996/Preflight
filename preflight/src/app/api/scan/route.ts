import {nanoid} from "nanoid";
import {NextResponse} from "next/server";
import {scanSite} from "@/lib/scan";
import {writeFreeDraft} from "@/lib/ai";
import {saveNewScan} from "@/lib/store";
import type {Report,Tone} from "@/lib/types";
export const maxDuration=120;
export async function POST(req:Request){
 try{
  const body=await req.json();const tone:Tone=["Professional","Friendly","Bold"].includes(body.tone)?body.tone:"Friendly";
  const id=nanoid(10);
  const scan = await scanSite(body.url);
  const draft=await writeFreeDraft(scan.site,tone);
  const report:Report={id,createdAt:new Date().toISOString(),tone,language:"auto",...scan,...draft,paid:false};
  await saveNewScan(report);return NextResponse.json({id});
 }catch(e:any){return NextResponse.json({error:e.message||"Unable to scan this website."},{status:400});}
}
