import { PublicError } from "./http.ts";
import * as gemini from "./gemini.ts";
import * as grok from "./grok.ts";

/**
 * AI provider dispatcher for Edge Functions.
 *
 * Mirrors `backend/app/services/ai.py`:
 *   1. If GEMINI_API_KEY is set, use Gemini.
 *   2. Otherwise, if GROK_API_KEY is set, use Grok.
 *   3. Otherwise, throw ai_not_configured (503).
 */

export interface AiTurn {
  role: "user" | "assistant";
  content: string;
}

export interface GenerateOptions {
  system: string;
  turns: AiTurn[];
  temperature?: number;
  maxOutputTokens?: number;
  responseSchema?: Record<string, unknown>;
}

export const aiConfigured = (): boolean => gemini.geminiConfigured() || grok.grokConfigured();

const providers = () => {
  const list = [];
  if (gemini.geminiConfigured()) list.push(gemini);
  if (grok.grokConfigured()) list.push(grok);
  if (list.length === 0) {
    throw new PublicError(
      "The AI service is not configured yet. An administrator needs to add GEMINI_API_KEY or GROK_API_KEY.",
      503,
      "ai_not_configured",
    );
  }
  return list;
};

export const generate = async (options: GenerateOptions): Promise<string> => {
  let lastError: unknown;
  for (const provider of providers()) {
    try {
      return await provider.generate(options);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
};

export const generateJson = async <T>(
  options: GenerateOptions & { responseSchema: Record<string, unknown> },
): Promise<T> => {
  let lastError: unknown;
  for (const provider of providers()) {
    try {
      return await provider.generateJson<T>(options);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
};
