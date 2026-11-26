// POST /api/relay/confirm { orderId, code } → { hash }. The rider path: our relayer wallet submits the buyer's
// delivery code, so a rider needs only a phone camera. Everything is checked before any gas is spent.
import { Contract } from "ethers";
import { apiError, handle } from "@/lib/api/respond";
import abi from "@/lib/chain/abi.json";
import { ADDRESSES } from "@/lib/chain/config";
import { errorSentence } from "@/lib/chain/errors";
import { rawOrders } from "@/lib/chain/read";
import { CONFIRM_TIMEOUT_MS, TIMEOUT_SENTENCE, isTimeout, rateLimited, relayer, sendSerial } from "@/lib/chain/relayer";
import { hashCode, parseCode } from "@/lib/code";
import type { Hex } from "@/lib/types";

export async function POST(req: Request) {
  return handle(async () => {
    const body = (await req.json().catch(() => null)) as { orderId?: unknown; code?: unknown } | null;
    const orderId = Number(body?.orderId);
    const raw = typeof body?.code === "string" ? body.code : "";
    const code = (/^0x[0-9a-fA-F]{20}$/.test(raw) ? raw.toLowerCase() : parseCode(raw)) as Hex | null;
    if (!Number.isSafeInteger(orderId) || orderId < 1 || !code)
      return apiError(400, "bad_request", "Send the order number and its 16-character delivery code.");
    if (rateLimited("relay", req, 10))
      return apiError(429, "rate_limited", "Too many tries. Wait a minute and try again.");

    const wallet = relayer();
    if (!wallet)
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

    try {
      const hash = await sendSerial(async () => {
        const tx = await new Contract(ADDRESSES.fides, abi, wallet).confirmDelivery(orderId, code);
        const receipt = await tx.wait(1, CONFIRM_TIMEOUT_MS);
        if (!receipt || receipt.status !== 1) throw new Error("The delivery confirmation reverted.");
        return tx.hash as Hex;
      });
      return Response.json({ hash });
    } catch (error) {
      return apiError(502, "relay_failed", isTimeout(error) ? TIMEOUT_SENTENCE : errorSentence(error));
    }
  });
}
