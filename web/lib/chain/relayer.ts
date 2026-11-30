// The server's hot wallet (RELAYER_PRIVATE_KEY). SERVER ONLY. Used by /api/relay/confirm and /api/gas-drip.
import { Wallet } from "ethers";
import { readProvider } from "@/lib/chain/read";
import type { Hex } from "@/lib/types";

/** QIE's eth_estimateGas can come in low (a swap estimated at 134k ran out of gas on mainnet), so pad by 50 %. */
export class PaddedWallet extends Wallet {
  override async estimateGas(tx: Parameters<Wallet["estimateGas"]>[0]): Promise<bigint> {
    return ((await super.estimateGas(tx)) * 3n) / 2n;
  }
}

/** The relayer wallet, or null when no key is configured. */
export function relayer(): Wallet | null {
  const key = process.env.RELAYER_PRIVATE_KEY;
  return key ? new PaddedWallet(key, readProvider()) : null;
}

let queue: Promise<unknown> = Promise.resolve();

/** How long a relayer send waits for its confirmation before giving up (and freeing the queue). */
export const CONFIRM_TIMEOUT_MS = 60_000;

/** The 502 sentence for a send that wasn't confirmed in time. */
export const isTimeout = (error: unknown) => (error as { code?: string })?.code === "TIMEOUT";
export const TIMEOUT_SENTENCE =
  "The network didn't confirm in time. It may still go through: check the order again in a minute.";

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
  // Vercel sets x-real-ip to the client address; a client can prepend fake entries to x-forwarded-for.
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) hits.clear();
  return recent.length > limit;
}
