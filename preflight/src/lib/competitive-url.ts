export function competitiveUrl(input: unknown) {
  if (typeof input !== "string" || input.length > 2048) throw new Error("Enter a valid public website URL.");
  const value = input.trim();
  if (!value) throw new Error("Enter a valid public website URL.");
  let url: URL;
  try { url = new URL(value.includes("://") ? value : "https://" + value); }
  catch { throw new Error("Enter a valid public website URL."); }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) {
    throw new Error("Enter a public HTTP or HTTPS URL on a standard web port.");
  }
  url.hash = "";
  return url;
}
