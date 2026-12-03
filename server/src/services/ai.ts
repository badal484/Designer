import { type Content, type GenerateContentParameters, GoogleGenAI, type Part } from '@google/genai';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';

/** The part of a Gemini response we read. */
export interface ModelResponse {
  text?: string | undefined;
  candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }>;
}

/** The part of the Gemini SDK we use, so tests can pass a fake. */
export interface ModelClient {
  models: {
    generateContent(params: GenerateContentParameters): Promise<ModelResponse>;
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

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface Ai {
  readonly enabled: boolean;
  /** A JSON answer that matches `schema`. */
  generate<T>(request: StructuredRequest<T>): Promise<T>;
  /** A plain-text reply in a conversation. */
  chat(request: { system: string; history: ChatTurn[]; message: string }): Promise<string>;
  /** A generated image, from reference photos and an instruction. */
  generateImage(request: { prompt: string; images: ImageInput[] }): Promise<ImageInput>;
}

export interface AiOptions {
  apiKey?: string;
  model: string;
  imageModel?: string;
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

const imagePart = (image: ImageInput): Part => ({ inlineData: { data: image.buffer.toString('base64'), mimeType: image.mimeType } });

/**
 * Turns a Zod schema into the JSON Schema Gemini constrains its output to.
 * Gemini rejects the `$schema` keyword, so it is dropped.
 */
export function toModelSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _ignored, ...jsonSchema } = z.toJSONSchema(schema) as Record<string, unknown>;
  return jsonSchema;
}

/** A quota of zero means the key's plan doesn't include the model; retrying won't help. */
const isZeroQuota = (err: unknown) => statusOf(err) === 429 && /limit:\s*0\b|"quotaValue"\s*:\s*"0"/.test(String((err as Error)?.message));

export function createAi(options: AiOptions): Ai {
  const { model, imageModel = 'gemini-2.5-flash-image', maxAttempts = 3, retryDelayMs = 800, timeoutMs = 30_000 } = options;
  const client: ModelClient | null =
    options.client ?? (options.apiKey ? new GoogleGenAI({ apiKey: options.apiKey }) : null);

  const requireClient = (): ModelClient => {
    if (!client) throw new HttpError(503, 'AI features are not set up on this server yet.');
    return client;
  };

  /** Calls Gemini, retrying transient failures with exponential backoff (1x, 2x, 4x). */
  async function call(params: GenerateContentParameters, hasOutput: (response: ModelResponse) => boolean): Promise<ModelResponse> {
    const ready = requireClient();
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const response = await ready.models.generateContent(params);
        if (!hasOutput(response)) throw new HttpError(502, 'The AI returned an empty answer. Please try again.');
        return response;
      } catch (err) {
        lastError = err;
        const status = statusOf(err);
        if (status === undefined || !TRANSIENT.has(status) || isZeroQuota(err) || attempt === maxAttempts) break;
        await sleep(retryDelayMs * 2 ** (attempt - 1));
      }
    }
    throw toUserError(lastError);
  }

  const hasText = (response: ModelResponse) => Boolean(response.text);

  return {
    enabled: client !== null,

    async generate<T>({ schema, prompt, system, images = [], temperature = 0.4 }: StructuredRequest<T>): Promise<T> {
      const response = await call(
        {
          model,
          contents: [{ role: 'user', parts: [...images.map(imagePart), { text: prompt }] }],
          config: {
            systemInstruction: system,
            temperature,
            responseMimeType: 'application/json',
            responseJsonSchema: toModelSchema(schema),
            httpOptions: { timeout: timeoutMs },
          },
        },
        hasText,
      );

      let raw: unknown;
      try {
        raw = JSON.parse(response.text ?? '');
      } catch {
        throw new HttpError(502, 'The AI returned an unreadable answer. Please try again.');
      }
      // The schema constrains generation, but we never trust the output blindly.
      const parsed = schema.safeParse(raw);
      if (!parsed.success) throw new HttpError(502, 'The AI returned an unexpected answer. Please try again.');
      return parsed.data;
    },

    async chat({ system, history, message }) {
      const contents: Content[] = [
        ...history.map((turn) => ({ role: turn.role === 'assistant' ? 'model' : 'user', parts: [{ text: turn.content }] })),
        { role: 'user', parts: [{ text: message }] },
      ];
      const response = await call(
        { model, contents, config: { systemInstruction: system, temperature: 0.7, httpOptions: { timeout: timeoutMs } } },
        hasText,
      );
      return (response.text ?? '').trim();
    },

    async generateImage({ prompt, images }) {
      const findImage = (response: ModelResponse) =>
        response.candidates?.[0]?.content?.parts?.find((part) => part.inlineData?.data)?.inlineData;
      const response = await call(
        {
          model: imageModel,
          contents: [{ role: 'user', parts: [...images.map(imagePart), { text: prompt }] }],
          config: { responseModalities: ['IMAGE'], httpOptions: { timeout: 90_000 } },
        },
        (res) => Boolean(findImage(res)),
      );
      const image = findImage(response)!;
      return { buffer: Buffer.from(image.data!, 'base64'), mimeType: image.mimeType ?? 'image/png' };
    },
  };
}

function toUserError(err: unknown): HttpError {
  if (err instanceof HttpError) return err;
  const status = statusOf(err);
  if (isZeroQuota(err)) {
    return new HttpError(503, "This AI feature isn't included in the server's current Gemini plan.");
  }
  if (status === 429) return new HttpError(503, 'The AI is busy right now. Please try again in a minute.');
  if (status !== undefined && TRANSIENT.has(status)) return new HttpError(503, 'The AI is unavailable right now. Please try again soon.');
  if (status === 400) return new HttpError(422, 'The AI could not process that. Try a clearer photo or different wording.');
  if (status === 401 || status === 403) {
    console.error('Gemini rejected the API key. Check GEMINI_API_KEY.');
    return new HttpError(503, 'AI features are not set up correctly on this server.');
  }
  console.error('AI request failed:', err);
  return new HttpError(502, 'The AI request failed. Please try again.');
}
