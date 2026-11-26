// GET /api/v1/sellers/:handle/listings → ListingView[], newest first, inactive ones included.
import { handle as run } from "@/lib/api/respond";
import { getListingViews } from "@/lib/chain/read";
import { CORS, ok, sellerAddress } from "../../../shared";

export { OPTIONS } from "../../../shared";

export async function GET(_req: Request, { params }: { params: Promise<{ handle: string }> }) {
  return run(async () => {
    const seller = await sellerAddress((await params).handle);
    if (seller instanceof Response) return seller;
    return ok(await getListingViews(seller));
  }, CORS);
}
