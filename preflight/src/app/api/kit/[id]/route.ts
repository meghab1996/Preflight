import { visualEntries, visualPath } from "@/lib/visuals";
import { formatLaunchKit } from "@/lib/launch-kit";
import {getReport} from "@/lib/store";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const r=await getReport(id);if(!r?.paid||!r.kit)return new Response("Not found",{status:404});
 const base = process.env.BASE_URL || request.url;
 const visuals = visualEntries.map(([type, { label, width, height }]) => {
   const url = new URL(visualPath(id, type), base);
   url.searchParams.set("download", "1");
   return `- [${label} · ${width}×${height}](${url.href})`;
 }).join("\n");
 const md = `${formatLaunchKit(r, r.kit)}\n## Launch visuals\n\n${visuals}\n`;
 return new Response(md,{headers:{"content-type":"text/markdown; charset=utf-8","content-disposition":`attachment; filename="preflight-${id}.md"`}});
}
