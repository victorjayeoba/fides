// GET /api/v1/price/qie → { usd, updatedAt, source: "QIE Oracle" }: QIE/USD from the QIE Oracle feed. Cached 60 s.
import { handle as run } from "@/lib/api/respond";
import { getQiePrice } from "@/lib/oracle";
import { CORS, fail } from "../../shared";

export { OPTIONS } from "../../shared";

export async function GET() {
  return run(async () => {
    try {
      const price = await getQiePrice();
      return Response.json(price, {
        headers: { ...CORS, "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60" },
      });
    } catch (error) {
      console.error("[price]", error instanceof Error ? error.message : error);
      return fail(503, "oracle_unavailable", "The QIE Oracle price can't be read right now.");
    }
  }, CORS);
}
