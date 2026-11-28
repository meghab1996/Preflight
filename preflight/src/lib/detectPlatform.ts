import * as cheerio from "cheerio";
import type { Platform } from "./platforms";

export function detectPlatform(html: string, url: string, $ = cheerio.load(html)): Platform {
  const source = `${url}\n${html}`.toLowerCase();
  const generator = $('meta[name="generator" i]').map((_, element) => $(element).attr("content") ?? "").get().join(" ").toLowerCase();

  if (/\/wp-(content|includes)\//.test(source) || generator.includes("wordpress")) return "wordpress";
  if (source.includes("cdn.shopify.com") || source.includes("shopify.theme")) return "shopify";
  if ($("[data-wf-page], [data-wf-site]").length || generator.includes("webflow")) return "webflow";
  if (source.includes("static.wixstatic.com") || generator.includes("wix")) return "wix";
  if (source.includes("static1.squarespace.com") || generator.includes("squarespace")) return "squarespace";
  if (source.includes("framerusercontent.com") || generator.includes("framer")) return "framer";
  return "custom";
}
