// POST /api/relay/confirm { orderId, code } → { hash }. The rider path: our relayer wallet submits the buyer's
// delivery code, so a rider needs only a phone camera. Everything is checked before any gas is spent.
import { Contract, Wallet } from "ethers";
import { apiError, handle } from "@/lib/api/respond";
import abi from "@/lib/chain/abi.json";
import { ADDRESSES } from "@/lib/chain/config";
import { errorSentence } from "@/lib/chain/errors";
import { rawOrders, readProvider } from "@/lib/chain/read";
import { hashCode, parseCode } from "@/lib/code";
import type { Hex } from "@/lib/types";

const LIMIT = 10; // requests per minute per IP
// ponytail: in-memory, per server instance; fine at this traffic, move to a shared store if abused
const hits = new Map<string, number[]>();
let queue: Promise<unknown> = Promise.resolve(); // one relayer tx at a time, so nonces never collide

function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 10_000) hits.clear();
  return recent.length > LIMIT;
}

export async function POST(req: Request) {
  return handle(async () => {
    const body = (await req.json().catch(() => null)) as { orderId?: unknown; code?: unknown } | null;
    const orderId = Number(body?.orderId);
    const raw = typeof body?.code === "string" ? body.code : "";
    const code = (/^0x[0-9a-fA-F]{20}$/.test(raw) ? raw.toLowerCase() : parseCode(raw)) as Hex | null;
    if (!Number.isSafeInteger(orderId) || orderId < 1 || !code)
      return apiError(400, "bad_request", "Send the order number and its 16-character delivery code.");

    const ip = (req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "local").split(",")[0].trim();
    if (limited(ip)) return apiError(429, "rate_limited", "Too many tries. Wait a minute and try again.");

    const key = process.env.RELAYER_PRIVATE_KEY;
    if (!key)
      return apiError(
        503,
        "relay_unconfigured",
        "Delivery confirmation without a wallet isn't set up here. Confirm with a wallet instead.",
      );

    const [order] = await rawOrders([orderId]);
    if (!order || order.status === 0n) return apiError(404, "order_not_found", `There's no order #${orderId}.`);
    if (order.status !== 1n)
      return apiError(409, "not_open", "This order is already closed. Reload to see its status.");
    if (hashCode(code) !== order.codeHash.toLowerCase())
      return apiError(400, "wrong_code", "That delivery code doesn't match this order. Check the code and try again.");

    const send = async () => {
      const fides = new Contract(ADDRESSES.fides, abi, new Wallet(key, readProvider()));
      const tx = await fides.confirmDelivery(orderId, code);
      const receipt = await tx.wait(1);
      if (!receipt || receipt.status !== 1) throw new Error("The delivery confirmation reverted.");
      return tx.hash as Hex;
    };
    const run = queue.then(send, send);
    queue = run.catch(() => undefined);
    try {
      return Response.json({ hash: await run });
    } catch (error) {
      return apiError(502, "relay_failed", errorSentence(error));
    }
  });
}
