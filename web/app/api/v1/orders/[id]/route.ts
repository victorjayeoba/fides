// GET /api/v1/orders/:id → OrderView, with txs.placed / txs.closed from the logs.
import { handle as run } from "@/lib/api/respond";
import { getOrderView } from "@/lib/chain/read";
import { CORS, fail, ok } from "../../shared";

export { OPTIONS } from "../../shared";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return run(async () => {
    const { id } = await params;
    if (!/^\d{1,12}$/.test(id) || Number(id) < 1) return fail(400, "bad_id", "Order numbers are whole numbers from 1.");
    const order = await getOrderView(Number(id));
    return order ? ok(order) : fail(404, "order_not_found", `There's no order #${id}.`);
  }, CORS);
}
