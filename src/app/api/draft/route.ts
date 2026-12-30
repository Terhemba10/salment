import { ApiError, GoogleGenAI, ThinkingLevel } from "@google/genai";
import { draftPrompt, parseDraftRequest, splitDraft } from "@/lib/draft";
import { BACKUP_MODEL, failureMessage, PRIMARY_MODEL, withFallback } from "@/lib/model-fallback";
import { checkLimit } from "@/lib/rate-limit";

export const maxDuration = 60;
const reply = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return reply(403, "Requests from other sites are not allowed.");

  const key = process.env.GEMINI_API_KEY;
  if (!key) return reply(503, "Drafts are not set up yet: the server has no Gemini API key.");

  const visitor = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const limited = checkLimit(visitor);
  if (limited) return reply(429, limited);

  if (Number(req.headers.get("content-length") ?? 0) > 80_000) return reply(413, "That is too much to draft from.");
  const request = parseDraftRequest(await req.text());
  if (!request) return reply(400, "That request could not be read.");

  const ai = new GoogleGenAI({ apiKey: key });
  const result = await withFallback(
    (model, timeoutMs) =>
      ai.models.generateContent({
        model,
        // No tools: whatever the notes say, this call can only return words for the visitor to check.
        contents: [{ role: "user", parts: [{ text: JSON.stringify({ deal: request.deal, notes: request.notes }) }] }],
        config: {
          systemInstruction: draftPrompt(request.channel),
          maxOutputTokens: 2048,
          ...(model === "gemini-3.8-flash" ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          abortSignal: AbortSignal.timeout(timeoutMs),
        },
      }),
    {
      primary: process.env.GEMINI_MODEL || PRIMARY_MODEL,
      backup: process.env.GEMINI_BACKUP_MODEL || BACKUP_MODEL,
      statusOf: (e) => (e instanceof ApiError ? e.status : 0),
      onFailure: (f) => console.error("Gemini draft failed", f.model, f.status, f.message),
    },
  );
  if ("failures" in result) {
    const { status, error } = failureMessage(result.failures);
    return reply(status, error);
  }
  const draft = splitDraft(result.value.text ?? "", request.channel);
  if (!draft.text) return reply(502, "The AI did not return a message. Please try again.");
  return Response.json(draft);
}
