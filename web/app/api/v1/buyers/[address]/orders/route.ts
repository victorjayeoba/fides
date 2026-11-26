// GET /api/v1/buyers/:address/orders?offset&limit → { orders: OrderView[], total }, newest first.
import { getAddress } from "ethers";
import { handle as run, isAddress } from "@/lib/api/respond";
import { getBuyerOrders } from "@/lib/chain/read";
import type { Address } from "@/lib/types";
import { CORS, fail, ok, paging } from "../../../shared";

export { OPTIONS } from "../../../shared";

export async function GET(req: Request, { params }: { params: Promise<{ address: string }> }) {
  return run(async () => {
    const { address } = await params;
    if (!isAddress(address))
      return fail(400, "bad_address", "That isn't a wallet address (0x followed by 40 hex characters).");
    const { offset, limit } = paging(req.url);
    return ok(await getBuyerOrders(getAddress(address) as Address, offset, limit));
  }, CORS);
}
