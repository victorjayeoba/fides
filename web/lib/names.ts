// .qie names ⇄ addresses through QIE's own MCP service (BUILD-PLAN §8). SERVER ONLY.
// Not found → null. Service down → throws (callers show the address instead). Results cached 10 minutes in
// memory, failures never. On the local chain, LOCAL_NAMES ("0xabc=tunde.qie,0xdef=ada.qie") replaces the service.

import { getAddress, isAddress } from "ethers";
import type { Address } from "@/lib/types";

const MCP_URL = "https://mcp.qie.digital/mcp";
const NAME_RE = /^[a-z0-9-]{1,63}\.qie$/;
const TTL_MS = 10 * 60_000;
const MISS_TTL_MS = 60_000; // a seller who just registered shouldn't wait 10 minutes
const TIMEOUT_MS = 10_000;
const MAX_ENTRIES = 2_000; // memory bound: anyone can make us look up arbitrary names

/** `Tunde.QIE`, `tunde` or `@tunde` → `tunde.qie`, or null if it can't be a .qie name. */
export function normalizeName(handle: string): string | null {
  let s = handle.trim().toLowerCase().replace(/^@/, "");
  if (!s.endsWith(".qie")) s += ".qie";
  return NAME_RE.test(s) ? s : null;
}

const cache = new Map<string, { value: unknown; until: number }>();

async function cached<T>(key: string, load: () => Promise<T | null>): Promise<T | null> {
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.value as T | null;
  const value = await load(); // throws → nothing cached
  if (cache.size >= MAX_ENTRIES) cache.clear(); // ponytail: drop everything at the cap; an LRU if hit rate matters
  cache.set(key, { value, until: Date.now() + (value ? TTL_MS : MISS_TTL_MS) });
  return value;
}

function localNames(): { byName: Map<string, Address>; byAddress: Map<string, string> } | null {
  if (process.env.NEXT_PUBLIC_CHAIN !== "local") return null;
  const byName = new Map<string, Address>();
  const byAddress = new Map<string, string>();
  for (const pair of (process.env.LOCAL_NAMES ?? "").split(",")) {
    const [addr, name] = pair.split("=").map((s) => s.trim());
    if (!addr || !name || !isAddress(addr) || !NAME_RE.test(name)) continue;
    byName.set(name, getAddress(addr) as Address);
    byAddress.set(addr.toLowerCase(), name);
  }
  return { byName, byAddress };
}

type Structured = { status?: string; name?: unknown; address?: unknown; contract?: unknown };

/** A name's address and the QIE ID record store contract that holds it (null on the local chain). */
export type NameRecord = { address: Address; store: Address | null };

/** One MCP `tools/call`. The reply is plain JSON or an SSE stream of `data:` lines. */
async function callTool(tool: string, args: Record<string, string>): Promise<Structured> {
  const res = await fetch(MCP_URL, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: tool, arguments: args } }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`name service answered HTTP ${res.status}`);
  const text = await res.text();
  const bodies = text.trimStart().startsWith("{")
    ? [text]
    : text
        .split(/\r?\n/)
        .filter((l) => l.startsWith("data:"))
        .map((l) => l.slice(5).trim());
  for (const body of bodies) {
    let msg: { result?: { structuredContent?: Structured; isError?: boolean }; error?: { message?: string } };
    try {
      msg = JSON.parse(body);
    } catch {
      continue;
    }
    if (msg.error) throw new Error(`name service error: ${msg.error.message ?? "unknown"}`);
    const sc = msg.result?.structuredContent;
    if (msg.result && (msg.result.isError || sc?.status !== "ok")) throw new Error(`name service refused ${tool}`);
    if (sc) return sc;
  }
  throw new Error("name service sent no result");
}

/** `tunde.qie` → its record, or null if no such name. */
export async function resolveRecord(handle: string): Promise<NameRecord | null> {
  const name = normalizeName(handle);
  if (!name) return null;
  const local = localNames();
  if (local) {
    const address = local.byName.get(name);
    return address ? { address, store: null } : null;
  }
  return cached(`name:${name}`, async () => {
    const sc = await callTool("qie_resolve_name", { name, network: "mainnet" });
    if (typeof sc.address !== "string" || !isAddress(sc.address) || sc.name !== name) return null;
    const store = typeof sc.contract === "string" && isAddress(sc.contract) ? (getAddress(sc.contract) as Address) : null;
    return { address: getAddress(sc.address) as Address, store };
  });
}

/** `tunde.qie` → address, or null if no such name. */
export async function resolveName(handle: string): Promise<Address | null> {
  return (await resolveRecord(handle))?.address ?? null;
}

/** The QIE ID record store holding this name, or null (unknown, local chain or service down). Never throws. */
export async function nameStoreSafe(name: string): Promise<Address | null> {
  try {
    return (await resolveRecord(name))?.store ?? null;
  } catch {
    return null;
  }
}

/** Address → its verified `.qie` name, or null. The name must resolve back to the same address. */
export async function lookupName(address: string): Promise<string | null> {
  if (!isAddress(address)) return null;
  const local = localNames();
  if (local) return local.byAddress.get(address.toLowerCase()) ?? null;
  return cached(`addr:${address.toLowerCase()}`, async () => {
    const sc = await callTool("qie_reverse_lookup", { address, network: "mainnet" });
    if (typeof sc.name !== "string" || !NAME_RE.test(sc.name)) return null;
    if (typeof sc.address !== "string" || sc.address.toLowerCase() !== address.toLowerCase()) return null;
    const back = await resolveName(sc.name); // round trip: a reverse record alone could claim any name
    return back?.toLowerCase() === address.toLowerCase() ? sc.name : null;
  });
}

/** lookupName that answers null when the service is down. For pages that can fall back to the address. */
export async function lookupNameSafe(address: string): Promise<string | null> {
  try {
    return await lookupName(address);
  } catch {
    return null;
  }
}
