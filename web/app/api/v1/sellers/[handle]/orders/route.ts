// GET /api/v1/sellers/:handle/orders?offset&limit → { orders: OrderView[], total }, newest first.
import { handle as run } from "@/lib/api/respond";
import { getSellerOrders } from "@/lib/chain/read";
import { CORS, ok, paging, sellerAddress } from "../../../shared";

export { OPTIONS } from "../../../shared";

export async function GET(req: Request, { params }: { params: Promise<{ handle: string }> }) {
  return run(async () => {
    const seller = await sellerAddress((await params).handle);
    if (seller instanceof Response) return seller;
    const { offset, limit } = paging(req.url);
    return ok(await getSellerOrders(seller, offset, limit));
  }, CORS);
}
