import { platformNames, type EditorPlatform, type PlatformFix } from "./platforms";
import { completeWithOpenAI, hasOpenAI } from "./openai-failover";
import { getSiteName, hasVisualCopy } from "./visuals";
import type { Report, Tone, SiteData } from "./types";
const siteFacts=(s:SiteData,description?:string)=>JSON.stringify({url:s.url,title:s.title,description:s.description,ogTitle:s.ogTitle,ogDescription:s.ogDescription,h1:s.h1,h2s:s.h2s,visibleText:s.text,founderDescription:description||""});
export async function writeFreeDraft(site: SiteData, tone: Tone, description?: string) {
  try {
    const linkedin = (await writeFree(site, tone, description)).trim();
    if (linkedin) return { linkedin, linkedinSample: false };
  } catch {
    // The report can still offer a draft based on the site's supplied details.
  }
  const name = getSiteName(site);
  const summary = description || site.description || site.ogDescription;
  const sections = [`Take a look at ${name}.`, summary, `Learn more at ${site.url}`, "What do you think?"];
  return { linkedin: sections.filter(Boolean).join("\n\n"), linkedinSample: true };
}

async function writeFree(s:SiteData,tone:Tone,description?:string) {
  if (!hasOpenAI()) throw new Error("AI generation is temporarily unavailable.");
  const r=await completeWithOpenAI({temperature:0.6,response_format:{type:"json_schema",json_schema:{name:"free_post",strict:true,schema:{type:"object",properties:{linkedin:{type:"string"}},required:["linkedin"],additionalProperties:false}}},messages:[
    {role:"system",content:`Write one natural LinkedIn launch post. Detect and use the language of the supplied site content; default to English. Tone: ${tone}. Use only supplied facts. Never invent features, metrics, customers or testimonials. No hype words. Maximum 2 emojis.`},
    {role:"user",content:siteFacts(s,description)}
  ]});
  return JSON.parse(r.choices[0].message.content||'{"linkedin":""}').linkedin as string;
}
const firstCommentInstructions = "Write the maker’s first Product Hunt comment in the first person. Explain why I built the product and what it does, using only facts from the supplied site. If the site does not state a motivation, describe the product’s stated purpose without inventing a backstory. Introduce the maker as [Your name] exactly and never invent or use a real maker name. End with one question asking for feedback. Include only one question and use at most 1,000 characters.";

function validateFirstComment(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 1000) return;
  const comment = value.trim();
  if (comment.includes("[Your name]") && comment.endsWith("?") && comment.indexOf("?") === comment.length - 1) {
    return comment;
  }
}

export async function writeProductHuntFirstComment(report: Report) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await completeWithOpenAI({
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "product_hunt_first_comment",
          strict: true,
          schema: {
            type: "object",
            properties: { productHuntFirstComment: { type: "string" } },
            required: ["productHuntFirstComment"],
            additionalProperties: false,
          },
        },
      },
      messages: [
        { role: "system", content: `${firstCommentInstructions} Tone: ${report.tone}. Use the site's language, defaulting to English.` },
        { role: "user", content: siteFacts(report.site) },
      ],
    });
    const result = JSON.parse(response.choices[0].message.content || "{}");
    const comment = validateFirstComment(result.productHuntFirstComment);
    if (comment) return comment;
  }
  throw new Error("Could not generate a valid Product Hunt first comment.");
}

const fixesSchema = {type:"array",items:{type:"object",properties:{id:{type:"string"},problem:{type:"string"},affects:{type:"string"},snippet:{type:"string"},fix:{type:"string"},why:{type:"string"}},required:["id","problem","affects","snippet","fix","why"],additionalProperties:false}};
const fixInstructions = "Return a fix for each audit supplied, preserving its id. Explain who is affected and provide a one-line why explaining how the fix helps. Fixed snippet must be a corrected HTML snippet based on the offending snippet. If no snippet is available, give a safe generic example and say it is illustrative.";

function failedAudits({ audits }: Pick<Report, "audits">) {
  return audits.filter(audit => audit.score !== null && audit.score < 1).slice(0, 15).map(audit => ({
    id: audit.id,
    title: audit.title,
    description: audit.description,
    snippet: audit.nodes?.find(node => node.snippet)?.snippet ?? audit.snippet,
  }));
}

export async function writeAccessibilityFixes(report: Pick<Report, "audits" | "site" | "tone">) {
  const audits = failedAudits(report);
  if (audits.length === 0) return [];

  const response = await completeWithOpenAI({
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "accessibility_fixes",
        strict: true,
        schema: { type: "object", properties: { fixes: fixesSchema }, required: ["fixes"], additionalProperties: false },
      },
    },
    messages: [
      { role: "system", content: `${fixInstructions} Tone: ${report.tone}. Use the site's language, defaulting to English.` },
      { role: "user", content: JSON.stringify({ site: siteFacts(report.site), audits }) },
    ],
  });
  const { fixes } = JSON.parse(response.choices[0].message.content || "{}") as Pick<NonNullable<Report["kit"]>, "fixes">;
  if (!fixes || fixes.length !== audits.length || audits.some(audit => !fixes.some(fix => fix.id === audit.id))) {
    throw new Error("Could not generate fixes for all failed audits.");
  }
  return fixes;
}

const visualProperties = {
  visualHeadline: { type: "string" },
  galleryBullets: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 3 },
  howItWorks: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 3 },
};
const visualFields = Object.keys(visualProperties);
const visualInstructions = "Write a visualHeadline of at most 40 characters, exactly three galleryBullets stating benefits of at most 40 characters each, and exactly three howItWorks steps of at most 45 characters each. Use only facts from the extracted site, without using founderDescription or inventing capabilities, benefits or steps. Keep every field on a single line. Use the site's language, defaulting to English.";

export async function writeVisualCopy(report: Report) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await completeWithOpenAI({
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "launch_visuals",
          strict: true,
          schema: { type: "object", properties: visualProperties, required: visualFields, additionalProperties: false },
        },
      },
      messages: [
        { role: "system", content: `${visualInstructions} Tone: ${report.tone}.` },
        { role: "user", content: siteFacts(report.site) },
      ],
    });
    const copy = JSON.parse(response.choices[0].message.content || "{}");
    if (hasVisualCopy(copy)) {
      return { visualHeadline: copy.visualHeadline, galleryBullets: copy.galleryBullets, howItWorks: copy.howItWorks };
    }
  }
  throw new Error("Could not generate valid copy for the launch visuals.");
}

export async function writePaid(report:Report) {
  if (!hasOpenAI()) throw new Error("OPENAI_API_KEY is required to generate the full kit.");
  const failed = failedAudits(report);
  const schema={type:"object",properties:{
    linkedin:{type:"string"},xThread:{type:"array",items:{type:"string"},minItems:3,maxItems:6},
    tagline:{type:"string"},description:{type:"string"},productHuntFirstComment:{type:"string"},hooks:{type:"array",items:{type:"string"},minItems:5,maxItems:5},
    fixes: fixesSchema,
    ...visualProperties
  },required:["linkedin","xThread","tagline","description","productHuntFirstComment","hooks","fixes",...visualFields],additionalProperties:false};
  const prompt=`Create a factual launch kit and fixes. Tone ${report.tone}. Use only site facts; no invented claims. Detect the language from the site content and use it; default to English. LinkedIn <=3000 chars; each X post <=280 chars; tagline <=60 chars; Product Hunt description <=260 chars; exactly five hooks. ${fixInstructions} ${firstCommentInstructions} For the first comment, use only the supplied site fields and disregard founderDescription. ${visualInstructions}`;
  let result:any;
  for(let attempt=0;attempt<2;attempt++){
    const r=await completeWithOpenAI({temperature:0.5,response_format:{type:"json_schema",json_schema:{name:"launch_kit",strict:true,schema}},messages:[{role:"system",content:prompt},{role:"user",content:JSON.stringify({site:siteFacts(report.site,report.productDescription),audits:failed})}]});
    result=JSON.parse(r.choices[0].message.content||"{}");
    const valid=result.linkedin?.length<=3000&&result.xThread?.length>=3&&result.xThread?.length<=6&&result.xThread.every((x:string)=>x.length<=280)&&result.tagline?.length<=60&&result.description?.length<=260&&result.hooks?.length===5;
    result.productHuntFirstComment = validateFirstComment(result.productHuntFirstComment);
    if(valid && result.productHuntFirstComment && hasVisualCopy(result)) break;
    if(attempt===1){
      result.linkedin=cut(result.linkedin,3000); result.xThread=(result.xThread||[]).slice(0,6).map((x:string)=>cut(x,280));
      result.tagline=cut(result.tagline,60); result.description=cut(result.description,260);
    }
  }
  result.productHuntFirstComment ??= await writeProductHuntFirstComment(report);
  if (!hasVisualCopy(result)) Object.assign(result, await writeVisualCopy(report));
  return result;
}
function cut(s:string,n:number){if(!s||s.length<=n)return s||"";const t=s.slice(0,n+1);const i=Math.max(t.lastIndexOf(". "),t.lastIndexOf("! "),t.lastIndexOf("? "));return t.slice(0,i>n*0.55?i+1:n).trim();}

export async function writePlatformFixes(report: Report, platform: EditorPlatform): Promise<PlatformFix[]> {
  const auditDetails = new Map(report.audits.map(audit => [audit.id, audit]));
  const issues = (report.kit?.fixes ?? []).map(fix => {
    const audit = auditDetails.get(fix.id);
    return {
      auditId: fix.id,
      title: audit?.title ?? fix.problem,
      description: audit?.description,
      selector: audit?.nodes?.find(node => node.selector)?.selector,
      snippet: audit?.nodes?.find(node => node.snippet)?.snippet || audit?.snippet || fix.snippet,
      suggestedFix: fix.fix,
    };
  });
  if (!issues.length) return [];

  const response = await completeWithOpenAI({
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "platform_accessibility_fixes",
        strict: true,
        schema: {
          type: "object",
          properties: {
            fixes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  auditId: { type: "string" },
                  steps: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 4 },
                  needsCode: { type: "boolean" },
                },
                required: ["auditId", "steps", "needsCode"],
                additionalProperties: false,
              },
            },
          },
          required: ["fixes"],
          additionalProperties: false,
        },
      },
    },
    messages: [
      {
        role: "system",
        content: `Write practical accessibility fixes for the ${platformNames[platform]} editor. Return one result per supplied auditId and preserve each ID exactly. Give 2–4 short, ordered steps with no numbering in the strings. Only name editor menus or settings you are confident exist. If instructions depend on the theme or template, state that plainly, for example: In your theme editor, find the header section. Never invent plugin or app names. Set needsCode to true when a theme or code edit is required. Use the site's language, defaulting to English. Tone: ${report.tone}.`,
      },
      { role: "user", content: JSON.stringify({ site: siteFacts(report.site), issues }) },
    ],
  });

  const { fixes } = JSON.parse(response.choices[0].message.content || "{}") as { fixes?: PlatformFix[] };
  const byId = new Map(fixes?.map(fix => [fix.auditId, fix]));
  return issues.map(({ auditId }) => {
    const fix = byId.get(auditId);
    if (!fix || typeof fix.needsCode !== "boolean" || !Array.isArray(fix.steps) ||
      fix.steps.length < 2 || fix.steps.length > 4 || fix.steps.some(step => typeof step !== "string" || !step.trim())) {
      throw new Error("The generated platform checklist was incomplete.");
    }
    return { ...fix, steps: fix.steps.map(step => step.replace(/\s+/g, " ").trim()) };
  });
}
