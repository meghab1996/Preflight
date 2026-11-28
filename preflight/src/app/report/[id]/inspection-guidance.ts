import type { IssueCategory } from "@/lib/inspection-types";

export const recommendations: Record<string, { text: string; example?: string }> = {
  "button-name": {
    text: "Give the button a name that describes its action. Use visible text, or an aria-label if the button only contains an icon.",
    example: '<button type="button" aria-label="Open menu">…</button>',
  },
  "link-name": {
    text: "Give the link descriptive text that identifies where it goes. For an icon-only link, provide an accessible name.",
    example: '<a href="/pricing">View pricing</a>',
  },
  "image-alt": {
    text: "Describe meaningful images with an alt attribute. For purely decorative images, use an empty alt attribute.",
    example: '<img src="/chart.png" alt="Monthly signups rose from 20 to 50">',
  },
  "color-contrast": { text: "Increase the contrast between the text and its background, then check the same element in its normal and interactive states." },
  "label": { text: "Associate a visible label with the form field so users and assistive technology can identify its purpose.", example: '<label for="email">Email</label>\n<input id="email" type="email">' },
  "document-title": { text: "Add a unique page title that describes the page’s content or purpose.", example: "<title>Pricing | Example</title>" },
  "meta-description": { text: "Add a concise and accurate summary of this page in its meta description." },
  "html-has-lang": { text: "Set the document language to the language of the page’s content.", example: '<html lang="en">' },
};

export const categoryGuidance: Record<IssueCategory, string> = {
  accessibility: "Review how the affected element is labelled, structured, or operated and apply the audit’s guidance.",
  seo: "Review the affected page and apply Lighthouse’s guidance for making its content easier for search engines to discover and interpret.",
  performance: "Investigate this finding in the page’s performance trace and follow the audit’s guidance to reduce its cost.",
  ux: "Review the reported browser behaviour and apply the audit’s recommended practice.",
};
