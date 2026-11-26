// Helpers for the public trust API (/api/v1/*): CORS for any origin, the shared error envelope, handle lookup.
import { apiError } from "@/lib/api/respond";
import { resolveHandle } from "@/lib/chain/read";
import type { Address } from "@/lib/types";

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};

export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
export const ok = (data: unknown) => Response.json(data, { headers: CORS });
export const fail = (status: number, code: string, message: string) => apiError(status, code, message, CORS);

/** `tunde.qie` / `tunde` / `0x…` → address, or the error Response to send. */
export async function sellerAddress(handle: string): Promise<Address | Response> {
  let found;
  try {
    found = await resolveHandle(handle);
  } catch {
    return fail(503, "names_unavailable", "The .qie name service is down. Try the seller's 0x address instead.");
  }
  return found?.address ?? fail(404, "name_not_found", `No seller called ${handle}.`);
}

/** ?offset & ?limit with sane defaults (limit 1..100). */
export function paging(url: string) {
  const q = new URL(url).searchParams;
  const offset = Math.max(0, Math.floor(Number(q.get("offset") ?? 0)) || 0);
  const limit = Math.min(100, Math.max(1, Math.floor(Number(q.get("limit") ?? 50)) || 50));
  return { offset, limit };
}
