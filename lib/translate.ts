import { getApiBaseUrl } from "@/constants/oauth";

/** Translate one Markdown chunk to Myanmar through the hosted /api/translate route. */
export async function translateChunk(text: string): Promise<{ text: string }> {
  const base = getApiBaseUrl();
  if (!base) {
    throw new Error("API server URL မသတ်မှတ်ရသေးပါ (EXPO_PUBLIC_API_BASE_URL)");
  }
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (process.env.EXPO_PUBLIC_APP_KEY) headers["x-app-key"] = process.env.EXPO_PUBLIC_APP_KEY;
  const response = await fetch(`${base}/api/translate`, {
    method: "POST",
    headers,
    body: JSON.stringify({ text }),
  });
  const body = (await response.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!response.ok) throw new Error(body.error || `Translate failed: HTTP ${response.status}`);
  return { text: body.text ?? "" };
}
