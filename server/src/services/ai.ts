import { type GenerateContentParameters, GoogleGenAI, type Part } from '@google/genai';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';

/** The part of the Gemini SDK we use, so tests can pass a fake. */
export interface ModelClient {
  models: {
    generateContent(params: GenerateContentParameters): Promise<{ text?: string | undefined }>;
  };
}

export interface ImageInput {
  buffer: Buffer;
  mimeType: string;
}

export interface StructuredRequest<T> {
  /** The answer's shape. It is sent to the model and checked again on the way back. */
  schema: z.ZodType<T>;
  prompt: string;
  system?: string;
  images?: ImageInput[];
  temperature?: number;
}

export interface Ai {
  readonly enabled: boolean;
  generate<T>(request: StructuredRequest<T>): Promise<T>;
}

export interface AiOptions {
  apiKey?: string;
  model: string;
  /** Overrides the real SDK client (tests). */
  client?: ModelClient;
  maxAttempts?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
}

// Overloaded, rate limited or a passing server fault: worth another try.
const TRANSIENT = new Set([429, 500, 502, 503, 504]);

const statusOf = (err: unknown): number | undefined => {
  const status = (err as { status?: unknown })?.status;
  return typeof status === 'number' ? status : undefined;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Turns a Zod schema into the JSON Schema Gemini constrains its output to.
 * Gemini rejects the `$schema` keyword, so it is dropped.
 */
export function toModelSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _ignored, ...jsonSchema } = z.toJSONSchema(schema) as Record<string, unknown>;
  return jsonSchema;
}

export function createAi(options: AiOptions): Ai {
  const { model, maxAttempts = 3, retryDelayMs = 800, timeoutMs = 30_000 } = options;
  const client: ModelClient | null =
    options.client ?? (options.apiKey ? new GoogleGenAI({ apiKey: options.apiKey }) : null);

  async function callWithRetry(params: GenerateContentParameters): Promise<string> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const response = await client!.models.generateContent(params);
        if (!response.text) throw new HttpError(502, 'The AI returned an empty answer. Please try again.');
        return response.text;
      } catch (err) {
        lastError = err;
        const status = statusOf(err);
        if (status === undefined || !TRANSIENT.has(status) || attempt === maxAttempts) break;
        // Exponential backoff: 1x, 2x, 4x the base delay.
        await sleep(retryDelayMs * 2 ** (attempt - 1));
      }
    }
    throw toUserError(lastError);
  }

  return {
    enabled: client !== null,

    async generate<T>({ schema, prompt, system, images = [], temperature = 0.4 }: StructuredRequest<T>): Promise<T> {
      if (!client) throw new HttpError(503, 'AI features are not set up on this server yet.');

      const parts: Part[] = [
        ...images.map((image) => ({ inlineData: { data: image.buffer.toString('base64'), mimeType: image.mimeType } })),
        { text: prompt },
      ];
      const text = await callWithRetry({
        model,
        contents: [{ role: 'user', parts }],
        config: {
          systemInstruction: system,
          temperature,
          responseMimeType: 'application/json',
          responseJsonSchema: toModelSchema(schema),
          httpOptions: { timeout: timeoutMs },
        },
      });

      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        throw new HttpError(502, 'The AI returned an unreadable answer. Please try again.');
      }
      // The schema constrains generation, but we never trust the output blindly.
      const parsed = schema.safeParse(raw);
      if (!parsed.success) throw new HttpError(502, 'The AI returned an unexpected answer. Please try again.');
      return parsed.data;
    },
  };
}

function toUserError(err: unknown): HttpError {
  if (err instanceof HttpError) return err;
  const status = statusOf(err);
  if (status === 429) return new HttpError(503, 'The AI is busy right now. Please try again in a minute.');
  if (status !== undefined && TRANSIENT.has(status)) return new HttpError(503, 'The AI is unavailable right now. Please try again soon.');
  if (status === 400) return new HttpError(422, 'The AI could not process that. Try a clearer photo.');
  console.error('AI request failed:', err);
  return new HttpError(502, 'The AI request failed. Please try again.');
}
