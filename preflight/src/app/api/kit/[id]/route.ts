import {getReport} from "@/lib/store";
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const r=await getReport(id);if(!r?.paid||!r.kit)return new Response("Not found",{status:404});
 const k=r.kit;const md=`# ${r.site.title||r.site.url} — Preflight launch kit\n\n## LinkedIn\n${k.linkedin}\n\n## X thread\n${k.xThread.map((x,i)=>`${i+1}. ${x}`).join("\n\n")}\n\n## Product Hunt tagline\n${k.tagline}\n\n## Product Hunt description\n${k.description}\n\n## Alternative hooks\n${k.hooks.map(x=>`- ${x}`).join("\n")}\n\n## Accessibility fixes\n${k.fixes.map(f=>`### ${f.problem}\n\nAffects: ${f.affects}\n\n\`\`\`html\n${f.snippet}\n\`\`\`\n\n${f.fix}`).join("\n\n")}\n`;
 return new Response(md,{headers:{"content-type":"text/markdown; charset=utf-8","content-disposition":`attachment; filename="preflight-${id}.md"`}});
}
