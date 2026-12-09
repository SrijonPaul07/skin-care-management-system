// Small wrapper around fetch for the Express API.
// Requests go to /api on this same site; next.config.ts forwards them to the backend.
// The login token travels in an httpOnly cookie, so this code never touches it.

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

function buildUrl(path: string, query?: Query) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  }
  const qs = params.toString();
  return `/api${path}${qs ? `?${qs}` : ""}`;
}

async function request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), {
      method,
      credentials: "same-origin",
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection and try again.");
  }

  let json: { success?: boolean; message?: string; data?: T; error?: unknown } = {};
  let isJson = true;
  try {
    json = await res.json();
  } catch {
    // Not JSON: the Express API did not answer (it is not running, or it is
    // still waking up on Render's free tier) and the proxy replied instead.
    isJson = false;
  }

  if (!res.ok || json.success === false) {
    const fallback = !isJson && res.status >= 500
      ? process.env.NODE_ENV === "development"
        ? "Cannot reach the API server. Start the backend (cd backend, then npm run dev) and try again."
        : "Cannot reach the server right now. It may be waking up; please try again in a minute."
      : res.status >= 500
        ? "The server had a problem. Please try again in a moment."
        : "Request failed.";
    const fields =
      json.error && typeof json.error === "object" ? (json.error as Record<string, string>) : undefined;
    throw new ApiError(res.status, json.message || fallback, fields);
  }
  return json.data as T;
}

/** Same as request, but also returns the server's message (used for toasts). */
async function requestWithMessage<T>(method: string, path: string, body?: unknown) {
  const res = await fetch(buildUrl(path), {
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new ApiError(res.status, json.message || "Request failed.");
  }
  return { data: json.data as T, message: json.message as string };
}

/** Upload a file as the raw request body (used for journal photos). */
async function putBlob<T>(path: string, blob: Blob): Promise<T> {
  let res: Response;
  try {
    res = await fetch(buildUrl(path), {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": blob.type },
      body: blob,
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection and try again.");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) throw new ApiError(res.status, json.message || "Upload failed.");
  return json.data as T;
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>("GET", path, undefined, query),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body ?? {}),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body ?? {}),
  del: <T>(path: string) => request<T>("DELETE", path),
  postWithMessage: <T>(path: string, body?: unknown) => requestWithMessage<T>("POST", path, body ?? {}),
  putBlob,
};

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}
