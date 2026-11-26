// POST /api/gas-drip { address } → { hash }. Stretch S2, fees covered for new buyers: a brand-new wallet that holds
// QUSDC but no QIE gets 0.01 QIE from the relayer, once, so it can pay its first order's network fees.
import { Contract, getAddress, parseEther, parseUnits } from "ethers";
import { apiError, handle, isAddress } from "@/lib/api/respond";
import { ADDRESSES } from "@/lib/chain/config";
import { errorSentence } from "@/lib/chain/errors";
import { rpc } from "@/lib/chain/read";
import { CONFIRM_TIMEOUT_MS, TIMEOUT_SENTENCE, isTimeout, rateLimited, relayer, sendSerial } from "@/lib/chain/relayer";
import type { Hex } from "@/lib/types";

const DRIP = parseEther("0.01");
const MAX_QIE = parseEther("0.002");
const MIN_QUSDC = parseUnits("1", 6);
// ponytail: in-memory, per server instance, so a wallet could get one drip per instance; the nonce == 0 rule
// below caps the real loss at 0.01 QIE per fresh wallet. Persist this set if drips get farmed.
const dripped = new Set<string>();

export async function POST(req: Request) {
  return handle(async () => {
    const body = (await req.json().catch(() => null)) as { address?: unknown } | null;
    const raw = typeof body?.address === "string" ? body.address : "";
    if (!isAddress(raw)) return apiError(400, "bad_address", "Send the wallet address that needs QIE for fees.");
    if (rateLimited("drip", req, 5))
      return apiError(429, "rate_limited", "Too many requests. Wait a minute and try again.");

    const wallet = relayer();
    if (!wallet) return apiError(503, "drip_unconfigured", "Free network fees aren't available here.");

    const address = getAddress(raw);
    const notEligible = (why: string) => apiError(409, "not_eligible", why);
    if (dripped.has(address)) return notEligible("This wallet already got its free QIE for fees.");
    const [qie, qusdc, nonce] = await rpc((p) =>
      Promise.all([
        p.getBalance(address),
        new Contract(ADDRESSES.qusdc, ["function balanceOf(address) view returns (uint256)"], p).balanceOf(
          address,
        ) as Promise<bigint>,
        p.getTransactionCount(address),
      ]),
    );
    if (qie >= MAX_QIE) return notEligible("This wallet already has enough QIE for fees.");
    if (qusdc < MIN_QUSDC) return notEligible("Free fees are for wallets that hold at least 1 QUSDC to pay with.");
    if (nonce > 0) return notEligible("Free fees are only for brand-new wallets.");

    dripped.add(address); // before sending, so two quick requests can't both get a drip
    try {
      const hash = await sendSerial(async () => {
        const tx = await wallet.sendTransaction({ to: address, value: DRIP });
        const receipt = await tx.wait(1, CONFIRM_TIMEOUT_MS);
        if (!receipt || receipt.status !== 1) throw new Error("The transfer failed.");
        return tx.hash as Hex;
      });
      return Response.json({ hash });
    } catch (error) {
      if (!isTimeout(error)) dripped.delete(address); // a timed-out drip may still land: no second one
      return apiError(502, "drip_failed", isTimeout(error) ? TIMEOUT_SENTENCE : errorSentence(error));
    }
  });
}
