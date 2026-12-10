// Full documentation extraction pipeline for MM Extract.
// Keeps source structure, crawls same-origin HTML pages, and translates full content to Myanmar.

export type PageLink = { url: string; title: string };

export type PageDoc = {
  url: string;
  title: string;
  markdown: string;
  translated: string;
  status: "pending" | "working" | "done" | "error";
  error?: string;
};

export type CrawlProgress = {
  visited: number;
  queued: number;
  currentUrl: string;
};

export type CrawlResult = {
  pages: Array<{ url: string; title: string; markdown: string; links: PageLink[] }>;
  failures: Array<{ url: string; error: string }>;
};

const CRAWL_CONCURRENCY = 8;

export const decodeEntities = (value: string) =>
  value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&copy;/gi, "©")
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)));

const stripTags = (value: string) =>
  decodeEntities(value.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

const normalizeUrl = (value: string) => {
  const url = new URL(value);
  url.hash = "";
  return url.href.replace(/\/$/, "") || url.origin;
};

export async function fetchPage(url: string, timeoutMs = 15000): Promise<{ html: string; finalUrl: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: { Accept: "text/html,application/xhtml+xml" },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const contentType = response.headers.get("content-type") || "";
    const body = await response.text();
    if (contentType.includes("json") && /^\s*</.test(body)) {
      throw new Error("JSON Parse error: Unexpected character: <");
    }
    // response.url is the address after redirects (e.g. /guide -> /guide/). Relative links
    // must be resolved against THAT address, exactly like a browser does.
    return { html: body, finalUrl: response.url || url };
  } finally {
    clearTimeout(timer);
  }
}

// Many sites (static docs generators, WordPress, etc.) only serve a page at one of
// "/path" or "/path/". Because we normalise URLs without the trailing slash, a 404 is
// retried once with the other form before being reported as a failure.
export async function fetchPageWithFallback(url: string): Promise<{ html: string; finalUrl: string }> {
  try {
    return await fetchPage(url);
  } catch (error) {
    if (!(error instanceof Error) || !/HTTP (404|403|410)/.test(error.message)) throw error;
    const alt = url.endsWith("/") ? url.replace(/\/+$/, "") : `${url}/`;
    try {
      return await fetchPage(alt);
    } catch {
      throw error;
    }
  }
}

export async function fetchHtml(url: string, timeoutMs = 15000): Promise<string> {
  return (await fetchPage(url, timeoutMs)).html;
}

const SKIP_TITLES =
  /^(sign in|sign up|log in|login|logout|submit a request|skip to main content|home|español|deutsch|français|português|english)$/i;
const SKIP_PATHS =
  /(^|\/)(login|logout|signin|signup|register|search|wp-admin)(\/|$)/i;
const SKIP_EXTENSIONS =
  /\.(png|jpe?g|gif|svg|webp|avif|pdf|zip|css|js|ico|xml|json|txt|csv|mp[34]|woff2?|ttf|docx?|xlsx?|pptx?)$/i;

export function extractLinks(html: string, baseUrl: string, pathPrefix = "/"): PageLink[] {
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    return [];
  }
  const baseTag = html.match(/<base\s[^>]*href\s*=\s*["']([^"']+)["']/i);
  if (baseTag) {
    try {
      base = new URL(baseTag[1], base);
    } catch {
      // Ignore an invalid <base href>.
    }
  }
  // Docs sites (MkDocs etc.) serve pages as directories and use relative links such as
  // "install-python/". normalizeUrl() strips the trailing slash, which would make
  // /uv/guides + "install-python/" resolve to /uv/install-python (404). Restore the slash
  // for extension-less paths so relative links resolve against the page's own folder.
  if (!base.pathname.endsWith("/") && !/\.[a-z0-9]+$/i.test(base.pathname.split("/").pop() || "")) {
    base.pathname += "/";
  }

  const seen = new Set<string>();
  const out: PageLink[] = [];
  const re = /<a\s[^>]*?href\s*=\s*["']([^"'#]+)(?:#[^"']*)?["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(re)) {
    const href = match[1].trim();
    if (/^(mailto:|tel:|javascript:|data:)/i.test(href)) continue;
    let target: URL;
    try {
      target = new URL(href, base);
    } catch {
      continue;
    }
    if (target.protocol !== "http:" && target.protocol !== "https:") continue;
    if (target.origin !== base.origin) continue;
    const scopeRoot = pathPrefix === "/" ? "/" : pathPrefix.replace(/\/$/, "");
    if (pathPrefix !== "/" && target.pathname !== scopeRoot && !target.pathname.startsWith(pathPrefix)) continue;
    if (SKIP_PATHS.test(target.pathname) || SKIP_EXTENSIONS.test(target.pathname)) continue;
    target.hash = "";
    const key = normalizeUrl(target.href);
    if (seen.has(key)) continue;
    const title = stripTags(match[2]);
    if (!title || SKIP_TITLES.test(title)) continue;
    seen.add(key);
    out.push({ url: key, title: title.slice(0, 120) });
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
  body = main ? main[0] : body.replace(/<(nav|header|footer|aside|form)[\s\S]*?<\/\1>/gi, " ");

  body = body
    .replace(/<h1[^>]*>/gi, "\n\n# ")
    .replace(/<h2[^>]*>/gi, "\n\n## ")
    .replace(/<h3[^>]*>/gi, "\n\n### ")
    .replace(/<h[4-6][^>]*>/gi, "\n\n#### ")
    .replace(/<\/h[1-6]>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/((p|div|section|article|ul|ol|tr|table|blockquote))>/gi, "\n")
    .replace(/<p[^>]*>/gi, "\n")
    .replace(/<pre[^>]*>/gi, "\n\n```\n")
    .replace(/<\/pre>/gi, "\n```\n")
    .replace(/<code[^>]*>/gi, "`")
    .replace(/<\/code>/gi, "`")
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

export async function crawlSameOrigin(
  startUrl: string,
  onProgress?: (progress: CrawlProgress) => void,
  initialHtml?: string,
  onPage?: (page: CrawlResult["pages"][number], progress: CrawlProgress) => void,
): Promise<CrawlResult> {
  const start = normalizeUrl(startUrl);
  const startObject = new URL(start);
  const origin = startObject.origin;
  const firstPathSegment = startObject.pathname.split("/").filter(Boolean)[0];
  const pathPrefix = firstPathSegment ? `/${firstPathSegment}/` : "/";
  const queue = [start];
  const queued = new Set(queue);
  const visited = new Set<string>();
  const pages: CrawlResult["pages"] = [];
  const failures: CrawlResult["failures"] = [];

  let processed = 0;
  while (queue.length > 0) {
    const batch = queue.splice(0, CRAWL_CONCURRENCY);
    batch.forEach((currentUrl) => visited.add(currentUrl));
    onProgress?.({ visited: processed, queued: queue.length, currentUrl: batch[0] });

    const results = await Promise.all(
      batch.map(async (currentUrl) => {
        try {
          const fetched =
            currentUrl === start && initialHtml
              ? { html: initialHtml, finalUrl: currentUrl }
              : await fetchPageWithFallback(currentUrl);
          const html = fetched.html;
          const parsed = htmlToMarkdown(html);
          if (parsed.markdown.length < 20) throw new Error("ဖတ်လို့ရတဲ့ စာသား မတွေ့ပါ");
          const links = extractLinks(html, fetched.finalUrl, pathPrefix).filter((link) => new URL(link.url).origin === origin);
          return {
            page: {
              url: currentUrl,
              title: parsed.title || currentUrl,
              markdown: parsed.markdown,
              links,
            },
          };
        } catch (error) {
          return {
            failure: {
              url: currentUrl,
              error: error instanceof Error ? error.message : "Unknown crawl error",
            },
          };
        }
      }),
    );

    for (const result of results) {
      processed += 1;
      if (result.page) {
        pages.push(result.page);
        onPage?.(result.page, {
          visited: processed,
          queued: queue.length,
          currentUrl: result.page.url,
        });
        for (const link of result.page.links) {
          const normalized = normalizeUrl(link.url);
          if (!visited.has(normalized) && !queued.has(normalized)) {
            queued.add(normalized);
            queue.push(normalized);
          }
        }
      } else if (result.failure) {
        failures.push(result.failure);
      }
    }
    onProgress?.({ visited: processed, queued: queue.length, currentUrl: batch[batch.length - 1] });
  }

  return { pages, failures };
}

export function composeMarkdown(doc: PageDoc): string {
  const parts: string[] = [`> Source: ${doc.url}`, "", `# ${doc.title}`, ""];
  if (doc.translated) {
    parts.push(doc.translated, "", "---", "", "## Original (English)", "", doc.markdown);
  } else {
    parts.push(doc.markdown);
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
    // Keep the default slug.
  }
  return `${String(index).padStart(3, "0")}-${slug}.md`;
}

/** Topic = first folder under the docs root (e.g. /uv/concepts/x -> "concepts"). */
export function topicFor(url: string): string {
  try {
    const parts = new URL(url).pathname.split("/").filter(Boolean);
    if (parts.length >= 3) return parts[1];
    if (parts.length === 2) return parts[0];
    return parts[0] || "main";
  } catch {
    return "main";
  }
}

/** Key used to detect pages that carry exactly the same readable content. */
export function contentKeyFor(markdown: string): string {
  return markdown
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[`*_>#\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Canonical URL: drops index.html, query strings, trailing slashes, www. */
export function canonicalUrlFor(url: string): string {
  try {
    const u = new URL(url);
    u.hash = "";
    u.search = "";
    u.hostname = u.hostname.replace(/^www\./, "");
    u.pathname = u.pathname.replace(/\/index\.html?$/i, "").replace(/\/+$/, "");
    return u.href.replace(/\/$/, "");
  } catch {
    return url;
  }
}

/** Map of duplicate page url -> url of the first (original) page. */
export function findDuplicates(docs: Array<Pick<PageDoc, "url" | "markdown" | "status">>): Map<string, string> {
  const byContent = new Map<string, string>();
  const byUrl = new Map<string, string>();
  const dupes = new Map<string, string>();
  for (const doc of docs) {
    if (doc.status === "error") continue;
    const canon = canonicalUrlFor(doc.url);
    const seenUrl = byUrl.get(canon);
    if (seenUrl && seenUrl !== doc.url) {
      dupes.set(doc.url, seenUrl);
      continue;
    }
    byUrl.set(canon, doc.url);
    const key = contentKeyFor(doc.markdown);
    if (key.length < 40) continue;
    const seen = byContent.get(key);
    if (seen) dupes.set(doc.url, seen);
    else byContent.set(key, doc.url);
  }
  return dupes;
}
