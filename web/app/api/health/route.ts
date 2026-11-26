// GET /api/health → chain ID, latest block, Fides address and the relayer's QIE balance.
import { Wallet } from "ethers";
import { handle } from "@/lib/api/respond";
import { ADDRESSES, CHAIN } from "@/lib/chain/config";
import { readProvider } from "@/lib/chain/read";

export async function GET() {
  return handle(async () => {
    const provider = readProvider();
    const key = process.env.RELAYER_PRIVATE_KEY;
    const relayer = key ? new Wallet(key).address : null;
    const [network, block, balance] = await Promise.all([
      provider.send("eth_chainId", []) as Promise<string>,
      provider.getBlockNumber(),
      relayer ? provider.getBalance(relayer) : Promise.resolve(null),
    ]);
    return Response.json({
      ok: true,
      chainId: Number(network),
      chain: CHAIN.name,
      block,
      fides: ADDRESSES.fides,
      relayer: relayer ? { address: relayer, balanceWei: balance!.toString() } : null,
    });
  });
}
