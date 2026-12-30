import type { Content } from "@google/genai";

// A model rejects tool calls signed by a different model. Google's documented placeholder
// tells it to skip that check, which is needed when a question switches models part-way.
const SKIP = "skip_thought_signature_validator";

export const isSignatureError = (status: number, message: string) => status === 400 && /thought.?signature/i.test(message);

export const withoutSignatures = (contents: Content[]): Content[] =>
  contents.map((c) => ({
    ...c,
    parts: c.parts?.map((part) => ({ ...part, thoughtSignature: part.functionCall ? SKIP : undefined })),
  }));
