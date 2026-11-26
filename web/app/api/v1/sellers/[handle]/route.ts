// GET /api/v1/sellers/:handle → SellerView. The public trust API: any app can read a seller's bond and record.
// An address that never bonded returns an all-zero record.
import { handle as run } from "@/lib/api/respond";
import { getSellerView } from "@/lib/chain/read";
import { CORS, ok, sellerAddress } from "../../shared";

export { OPTIONS } from "../../shared";

export async function GET(_req: Request, { params }: { params: Promise<{ handle: string }> }) {
  return run(async () => {
    const seller = await sellerAddress((await params).handle);
    if (seller instanceof Response) return seller;
    return ok(await getSellerView(seller));
  }, CORS);
}
