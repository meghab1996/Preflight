import OpenAI from "openai";
import type { ChatCompletionCreateParamsNonStreaming } from "openai/resources/chat/completions";

export function hasOpenAI() {
  return Boolean(process.env.OPENAI_API_KEY?.trim() || process.env.OPENAI_BACKUP_API_KEY?.trim());
}

export async function withOpenAI<T>(request: (client: OpenAI, backup: boolean) => PromiseLike<T>, timeout = 20_000): Promise<T> {
  const primary = process.env.OPENAI_API_KEY?.trim();
  const backup = process.env.OPENAI_BACKUP_API_KEY?.trim();
  const createClient = (apiKey: string) => new OpenAI({ apiKey, timeout, maxRetries: 0 });

  if (primary) {
    try {
      return await request(createClient(primary), false);
    } catch (error) {
      if (!backup || primary === backup || !(error instanceof OpenAI.APIError) ||
          (error.status !== undefined && ![401, 403, 404, 408, 429].includes(error.status) && error.status < 500)) {
        throw error;
      }
    }
  }
  if (backup) return await request(createClient(backup), true);
  throw new Error("AI generation is temporarily unavailable.");
}

export function completeWithOpenAI(params: Omit<ChatCompletionCreateParamsNonStreaming, "model">, timeout?: number) {
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  return withOpenAI((client, backup) => client.chat.completions.create({
    ...params,
    model: backup ? process.env.OPENAI_BACKUP_MODEL || model : model,
  }), timeout);
}
