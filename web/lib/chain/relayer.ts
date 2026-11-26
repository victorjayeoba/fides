// The server's hot wallet (RELAYER_PRIVATE_KEY). SERVER ONLY. Used by /api/relay/confirm and /api/gas-drip.
import { Wallet } from "ethers";
import { readProvider } from "@/lib/chain/read";
import type { Hex } from "@/lib/types";

/** The relayer wallet, or null when no key is configured. */
export function relayer(): Wallet | null {
  const key = process.env.RELAYER_PRIVATE_KEY;
  return key ? new Wallet(key, readProvider()) : null;
}

let queue: Promise<unknown> = Promise.resolve();

/** Runs one relayer send at a time, so two requests never pick the same nonce. */
export function sendSerial(send: () => Promise<Hex>): Promise<Hex> {
  const run = queue.then(send, send);
  queue = run.catch(() => undefined);
  return run;
}

// ponytail: in-memory, per server instance; fine at this traffic, move to a shared store if abused
const hits = new Map<string, number[]>();

/** True when `ip` made more than `limit` calls to `bucket` in the last minute (this call included). */
export function rateLimited(bucket: string, req: Request, limit: number): boolean {
  const ip = (req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "local").split(",")[0].trim();
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) hits.clear();
  return recent.length > limit;
}
