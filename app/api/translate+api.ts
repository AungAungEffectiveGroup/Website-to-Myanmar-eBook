// Expo Hosting API route (runs on Cloudflare Workers, not Node/Express).
// POST /api/translate  { text: string }  ->  { text: string }
// GEMINI_API_KEY must be set as a server-side (secret) environment variable on expo.dev.

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

const SYSTEM_PROMPT =
  "Translate the following Markdown documentation into formal written Myanmar (Burmese). " +
  "Keep Markdown structure, headings, links, inline code and fenced code blocks unchanged. " +
  "Do not translate code, commands, file names or URLs. Output only the translation.";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return json({ error: "GEMINI_API_KEY is not configured" }, 500);

  // Optional shared secret: stops casual abuse of the public endpoint.
  const appKey = process.env.APP_SHARED_KEY;
  if (appKey && request.headers.get("x-app-key") !== appKey) {
    return json({ error: "Unauthorized" }, 401);
  }

  let text = "";
  try {
    const body = (await request.json()) as { text?: unknown };
    text = typeof body.text === "string" ? body.text : "";
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }
  if (!text || text.length > 20000) return json({ error: "text is required (max 20000 chars)" }, 400);

  const response = await fetch(GEMINI_URL, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: text },
      ],
    }),
  });
  if (!response.ok) {
    return json({ error: `Gemini ${response.status}: ${(await response.text()).slice(0, 300)}` }, 502);
  }
  const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return json({ text: data.choices?.[0]?.message?.content ?? "" });
}
