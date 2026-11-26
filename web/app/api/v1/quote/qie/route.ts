// GET /api/v1/quote/qie?amount6= → { qieWei, maxQieWei }: how much QIE buys exactly `amount6` QUSDC on QIEDEX
// (router.getAmountsIn on the WQIE/QUSDC pair), plus 2 % slippage for swapETHForExactTokens. Mainnet only.
import { Contract } from "ethers";
import { handle as run } from "@/lib/api/respond";
import { ADDRESSES, CHAIN } from "@/lib/chain/config";
import { rpc } from "@/lib/chain/read";
import { CORS, fail, ok } from "../../shared";

export { OPTIONS } from "../../shared";

const SLIPPAGE_BPS = 200n;
const ROUTER_ABI = ["function getAmountsIn(uint256 amountOut, address[] path) view returns (uint256[] amounts)"];

export async function GET(req: Request) {
  return run(async () => {
    if (CHAIN.id !== 1990) return fail(503, "swap_unavailable", "Swapping QIE for QUSDC only works on QIE Mainnet.");
    const raw = new URL(req.url).searchParams.get("amount6") ?? "";
    if (!/^\d{1,12}$/.test(raw) || BigInt(raw) === 0n)
      return fail(400, "bad_amount", "amount6 is a whole number of QUSDC micro-units, e.g. 10000000 for 10.00 QUSDC.");
    let amounts: bigint[];
    try {
      amounts = await rpc((p) =>
        new Contract(ADDRESSES.qiedexRouter, ROUTER_ABI, p).getAmountsIn(BigInt(raw), [
          ADDRESSES.wqie,
          ADDRESSES.qusdc,
        ]),
      );
    } catch (error) {
      if ((error as { code?: string }).code !== "CALL_EXCEPTION") throw error; // RPC down → 500 from handle()
      return fail(422, "no_liquidity", "QIEDEX doesn't have enough QUSDC for that amount right now.");
    }
    const qieWei = amounts[0];
    return ok({ qieWei: qieWei.toString(), maxQieWei: ((qieWei * (10_000n + SLIPPAGE_BPS)) / 10_000n).toString() });
  }, CORS);
}
