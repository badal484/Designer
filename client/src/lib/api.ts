/** A failed API call, with the server's user-facing message. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly issues: Array<{ path: string; message: string }> = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Field-level messages, keyed by field name, for showing next to inputs. */
  fieldErrors(): Record<string, string> {
    const errors: Record<string, string> = {};
    for (const issue of this.issues) errors[issue.path] ??= issue.message;
    return errors;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  json?: unknown;
  form?: FormData;
  signal?: AbortSignal;
}

/** Calls the Styloom API. The session cookie travels automatically (same origin). */
export async function api<T>(path: string, { method = 'GET', json, form, signal }: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: json === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: json === undefined ? form : JSON.stringify(json),
      signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, "Can't reach Styloom right now. Check your connection and try again.");
  }

  if (response.status === 204) return undefined as T;
  const body = (await response.json().catch(() => null)) as { error?: string; issues?: ApiError['issues'] } | null;
  if (!response.ok) {
    throw new ApiError(response.status, body?.error ?? 'Something went wrong. Please try again.', body?.issues);
  }
  return body as T;
}

export const errorMessage = (err: unknown) =>
  err instanceof Error ? err.message : 'Something went wrong. Please try again.';
