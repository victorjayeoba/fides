// Shared JSON helpers for route handlers. Errors always look like { "error": { "code", "message" } }.

export function apiError(status: number, code: string, message: string, headers?: HeadersInit) {
  return Response.json({ error: { code, message } }, { status, headers });
}

export const isAddress = (value: string | null | undefined): value is `0x${string}` =>
  !!value && /^0x[0-9a-fA-F]{40}$/.test(value);

/** Wraps a handler so unexpected failures return the shared error shape instead of an HTML 500. */
export async function handle(fn: () => Promise<Response>, headers?: HeadersInit) {
  try {
    return await fn();
  } catch (error) {
    console.error("[api]", error instanceof Error ? error.message : error);
    return apiError(500, "internal", "Something failed on our side. Try again in a moment.", headers);
  }
}
