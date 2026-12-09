// Crawl related links, convert HTML to Markdown and translate to Myanmar (Burmese).
// No API key needed: translation uses the public Google Translate "gtx" endpoint.

export type PageLink = { url: string; title: string };

export type PageDoc = {
  url: string;
  title: string;
  markdown: string;
  translated: string;
  status: "pending" | "working" | "done" | "error";
  error?: string;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const decodeEntities = (value: string) =>
  value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&copy;/gi, "©")
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)));

const stripTags = (value: string) =>
  decodeEntities(value.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

export async function fetchHtml(url: string, timeoutMs = 15000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: { Accept: "text/html,application/xhtml+xml" },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

const SKIP_TITLES =
  /^(sign in|sign up|log in|login|submit a request|skip to main content|home|español|deutsch|français|português|english)/i;

export function extractLinks(html: string, baseUrl: string, limit = 12): PageLink[] {
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    return [];
  }
  const seen = new Set<string>([base.href.replace(/\/$/, "")]);
  const out: PageLink[] = [];
  const re = /<a\s[^>]*?href\s*=\s*["']([^"'#]+)(?:#[^"']*)?["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(re)) {
    const href = match[1].trim();
    if (/^(mailto:|tel:|javascript:)/i.test(href)) continue;
    let target: URL;
    try {
      target = new URL(href, base);
    } catch {
      continue;
    }
    if (target.origin !== base.origin) continue;
    if (/\.(png|jpe?g|gif|svg|webp|pdf|zip|css|js|ico|xml)$/i.test(target.pathname)) continue;
    target.hash = "";
    const key = target.href.replace(/\/$/, "");
    if (seen.has(key)) continue;
    const title = stripTags(match[2]);
    if (!title || SKIP_TITLES.test(title)) continue;
    seen.add(key);
    out.push({ url: target.href, title: title.slice(0, 90) });
    if (out.length >= limit) break;
  }
  return out;
}

export function htmlToMarkdown(html: string): { title: string; markdown: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : "";

  let body = html
    .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  const main = body.match(/<main[\s\S]*?<\/main>/i) || body.match(/<article[\s\S]*?<\/article>/i);
  body = main
    ? main[0]
    : body.replace(/<(nav|header|footer|aside|form)[\s\S]*?<\/\1>/gi, " ");

  body = body
    .replace(/<h1[^>]*>/gi, "\n\n# ")
    .replace(/<h2[^>]*>/gi, "\n\n## ")
    .replace(/<h3[^>]*>/gi, "\n\n### ")
    .replace(/<h[4-6][^>]*>/gi, "\n\n#### ")
    .replace(/<\/h[1-6]>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|ul|ol|tr|table|blockquote)>/gi, "\n")
    .replace(/<p[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  const lines = decodeEntities(body)
    .split("\n")
    .map((line) => line.replace(/[ \t\u00a0]+/g, " ").trim());
  const out: string[] = [];
  for (const line of lines) {
    if (!line || line === "-" || line === "#" || line === "##" || line === "###") {
      if (out.length && out[out.length - 1] !== "") out.push("");
    } else {
      out.push(line);
    }
  }
  return { title, markdown: out.join("\n").trim() };
}

const GT_URL = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=my&dt=t";

async function translateChunk(chunk: string, attempt = 0): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(GT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `q=${encodeURIComponent(chunk)}`,
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Translate HTTP ${response.status}`);
    const data = (await response.json()) as unknown;
    const segments = Array.isArray(data) && Array.isArray(data[0]) ? (data[0] as unknown[]) : [];
    const text = segments
      .map((segment) => (Array.isArray(segment) && typeof segment[0] === "string" ? segment[0] : ""))
      .join("");
    if (!text) throw new Error("Empty translation");
    return text;
  } catch (error) {
    if (attempt < 2) {
      await sleep(700 * (attempt + 1));
      return translateChunk(chunk, attempt + 1);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function translateToMyanmar(
  text: string,
  onProgress?: (done: number, total: number) => void,
): Promise<string> {
  const chunks: string[] = [];
  let current = "";
  const pushLine = (line: string) => {
    if (current && current.length + line.length + 1 > 3500) {
      chunks.push(current);
      current = line;
    } else {
      current = current ? `${current}\n${line}` : line;
    }
  };
  for (const line of text.split("\n")) {
    if (line.length > 3500) {
      for (let i = 0; i < line.length; i += 3000) pushLine(line.slice(i, i + 3000));
    } else {
      pushLine(line);
    }
  }
  if (current) chunks.push(current);

  const results: string[] = [];
  for (let i = 0; i < chunks.length; i++) {
    results.push(chunks[i].trim() ? await translateChunk(chunks[i]) : chunks[i]);
    onProgress?.(i + 1, chunks.length);
    await sleep(200);
  }
  return results.join("\n");
}

export function composeMarkdown(doc: PageDoc): string {
  const parts: string[] = [`> Source: ${doc.url}`, ""];
  if (doc.translated) {
    parts.push(doc.translated, "", "---", "", "## Original (English)", "", doc.markdown);
  } else {
    parts.push(`# ${doc.title}`, "", doc.markdown);
  }
  return parts.join("\n");
}

export function fileNameFor(url: string, index: number): string {
  let slug = "page";
  try {
    const u = new URL(url);
    slug = (u.pathname.replace(/\/+$/, "").split("/").pop() || u.hostname)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "page";
  } catch {
    // keep default slug
  }
  return `${String(index).padStart(2, "0")}-${slug}.md`;
}
