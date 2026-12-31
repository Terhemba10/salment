import { ApiError, Content, GoogleGenAI, ThinkingLevel } from "@google/genai";
import { MAX_ATTACHMENT_CHARS } from "@/lib/attachment-rules";
import { MAX_BODY, parseChatRequest } from "@/lib/chat-request";
import { DECLARATIONS, systemPrompt } from "@/lib/declarations";
import { BACKUP_MODEL, failureMessage, PRIMARY_MODEL, withFallback } from "@/lib/model-fallback";
import { checkLimit } from "@/lib/rate-limit";
import { isSignatureError, withoutSignatures } from "@/lib/signatures";

export const maxDuration = 60;
const PRIMARY = process.env.GEMINI_MODEL || PRIMARY_MODEL;
const BACKUP = process.env.GEMINI_BACKUP_MODEL || BACKUP_MODEL;

const reply = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return reply(403, "Requests from other sites are not allowed.");

  const key = process.env.GEMINI_API_KEY;
  if (!key) return reply(503, "The agent is not set up yet: the server has no Gemini API key. The rest of the app still works.");

  // x-real-ip is set by Vercel and cannot be chosen by the visitor.
  const visitor = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const limited = checkLimit(visitor);
  if (limited) return reply(429, limited);

  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY * 4 + MAX_ATTACHMENT_CHARS) return reply(413, "This chat has grown too long. Start a new chat.");
  const parsed = parseChatRequest(await req.text());
  if ("error" in parsed) return reply(400, parsed.error);

  const ai = new GoogleGenAI({ apiKey: key });
  const generate = (model: string, contents: Content[], abortSignal: AbortSignal) =>
    ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: systemPrompt(parsed.today, parsed.currency),
        tools: [{ functionDeclarations: DECLARATIONS }],
        maxOutputTokens: 4096,
        // 3.8 Flash thinks at "medium" unless told otherwise; less keeps it quick. Flash-Lite already defaults to minimal.
        ...(model === "gemini-3.8-flash" ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
        abortSignal,
      },
    });
  const result = await withFallback(
    async (model, timeoutMs) => {
      const signal = AbortSignal.timeout(timeoutMs);
      try {
        return await generate(model, parsed.contents, signal);
      } catch (e) {
        if (!(e instanceof ApiError && isSignatureError(e.status, e.message))) throw e;
        return generate(model, withoutSignatures(parsed.contents), signal);
      }
    },
    {
      // Once a question has moved to the backup, its later steps stay there.
      primary: parsed.useBackup ? BACKUP : PRIMARY,
      backup: BACKUP,
      statusOf: (e) => (e instanceof ApiError ? e.status : 0),
      onFailure: (f) => console.error("Gemini request failed", f.model, f.status, f.message),
    },
  );
  if ("failures" in result) {
    const { status, error } = failureMessage(result.failures);
    return reply(status, error);
  }
  const content = result.value.candidates?.[0]?.content;
  if (!content?.parts?.length) return reply(502, "The AI did not return an answer. Please try rephrasing.");
  return Response.json({ content, backup: result.model === BACKUP });
}
