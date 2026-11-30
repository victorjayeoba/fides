// GET /api/judges → the judges' desk (/judges): the open demo order on DESK_LISTING_ID with its delivery QR link,
// how many desk orders were delivered, and the latest five. When none is open, the next one is placed after the
// response, by the team's demo buyer (DESK_BUYER_PRIVATE_KEY). Its delivery code is re-derived from the on-chain salt
// on every call, so nothing is stored. The key never leaves this file.
import { Contract } from "ethers";
import { after } from "next/server";
import { apiError, handle } from "@/lib/api/respond";
import abi from "@/lib/chain/abi.json";
import { ADDRESSES } from "@/lib/chain/config";
import { errorSentence } from "@/lib/chain/errors";
import { buyerOrderIds, getBalances, getListingView, orderTx, rawOrders, readProvider, rpc } from "@/lib/chain/read";
import { PaddedWallet, rateLimited } from "@/lib/chain/relayer";
import { codeMessage, deriveCode, hashCode, newSalt, qrUrl } from "@/lib/code";
import { SITE_URL } from "@/lib/format";
import type { Address, Hex, OrderStatus } from "@/lib/types";

const NO_STORE = { "Cache-Control": "no-store" };
const STATUS: OrderStatus[] = ["open", "open", "delivered", "claimed", "refunded"]; // index = Status enum
const MIN_QUSDC = 200_000n; // 0.2 QUSDC
const MIN_QIE = 10n ** 16n; // 0.01 QIE
const APPROVE = 5_000_000n; // 5 QUSDC, about 50 desk orders per approval
const RETRY_MS = 15_000; // after a failed placement, wait this long before trying again
const EMPTY =
  "The judges' desk has run out of demo funds. We're topping it up: try again in a few minutes, or see a live seller from the home page.";

/** The desk buyer's orders on the desk listing, newest first. */
async function deskOrders(buyer: Address, listingId: number) {
  // ponytail: reads every order of the desk buyer on each poll; fine for hundreds, keep a cursor if it gets to thousands
  const ids: number[] = [];
  for (let total = Infinity; ids.length < total;) {
    const page = await buyerOrderIds(buyer, ids.length);
    if (!page.ids.length) break;
    ids.push(...page.ids);
    total = page.total;
  }
  const raw = ids.length ? await rawOrders(ids) : [];
  return raw.map((o, i) => ({ id: ids[i], o })).filter(({ o }) => Number(o.listingId) === listingId);
}

// Placed and delivery transactions never change, so each is looked up once per server instance.
const known = new Map<string, Promise<unknown>>();
function once<T>(key: string, fn: () => Promise<T>): Promise<T> {
  let p = known.get(key) as Promise<T> | undefined;
  if (!p) {
    p = fn();
    known.set(key, p);
    p.then(
      (v) => v === undefined && known.delete(key),
      () => known.delete(key),
    );
  }
  return p;
}

// One placement at a time per server instance, so two laptops polling together can't place two orders.
// ponytail: per instance; two instances could each place one, and the extra order simply stays open
let placing: Promise<void> | null = null;
let failure: { at: number; message: string } | null = null;

async function placeNext(wallet: PaddedWallet, listingId: number) {
  const buyer = wallet.address as Address;
  // Re-check: a request that read before the last placement was mined can arrive here after it finished.
  if ((await deskOrders(buyer, listingId)).some(({ o }) => o.status === 1n)) return;
  // The listing's current price and window, so placeOrder can't fail with TermsChanged.
  const listing = await getListingView(listingId);
  if (!listing?.active) throw new Error("The desk listing is paused or missing.");
  const price = BigInt(listing.price6);
  // The padded wallet sends gasLimit = estimate × 1.5 (QIE estimates low); receipts come from the read provider.
  const send = async (tx: Promise<{ hash: string }>) => {
    const receipt = await readProvider().waitForTransaction((await tx).hash, 1, 120_000);
    if (receipt?.status !== 1) throw new Error("A desk transaction reverted.");
  };
  if (BigInt((await getBalances(buyer)).allowance6) < price) {
    const token = new Contract(ADDRESSES.qusdc, ["function approve(address, uint256) returns (bool)"], wallet);
    await send(token.approve(ADDRESSES.fides, price > APPROVE ? price : APPROVE));
  }
  const salt = newSalt();
  const code = deriveCode((await wallet.signMessage(codeMessage(salt))) as Hex);
  const fides = new Contract(ADDRESSES.fides, abi, wallet);
  await send(fides.placeOrder(listingId, price, listing.deliveryWindow, salt, hashCode(code)));
}

export async function GET(req: Request) {
  return handle(async () => {
    if (rateLimited("judges", req, 90))
      return apiError(429, "rate_limited", "Too many requests. Wait a minute and try again.", NO_STORE);
    const key = process.env.DESK_BUYER_PRIVATE_KEY;
    const listingId = Number(process.env.DESK_LISTING_ID);
    if (!key || !Number.isSafeInteger(listingId) || listingId < 1)
      return apiError(503, "desk_unconfigured", "The judges' desk isn't set up on this deployment.", NO_STORE);

    const wallet = new PaddedWallet(key, readProvider());
    const buyer = wallet.address as Address;
    const [orders, listing] = await Promise.all([deskOrders(buyer, listingId), getListingView(listingId)]);
    const open = orders.find(({ o }) => o.status === 1n);
    const shown = open ?? orders[0];

    if (!open) {
      const { qieWei, qusdc6 } = await getBalances(buyer);
      if (BigInt(qusdc6) < MIN_QUSDC || BigInt(qieWei) < MIN_QIE) return apiError(503, "desk_empty", EMPTY, NO_STORE);
      if (failure && Date.now() - failure.at < RETRY_MS)
        return apiError(502, "desk_failed", `The next demo order didn't go through: ${failure.message}`, NO_STORE);
      placing ??= placeNext(wallet, listingId)
        .then(
          () => void (failure = null),
          (error) => {
            console.error("[judges]", error instanceof Error ? error.message : error);
            failure = { at: Date.now(), message: errorSentence(error) };
          },
        )
        .finally(() => (placing = null));
      after(placing); // keeps the function alive until the order is mined
    }

    const recent = await Promise.all(
      orders
        .filter(({ o }) => o.status === 2n)
        .slice(0, 5)
        .map(({ id, o }) =>
          once(`d${id}`, async () => {
            const block = Number(o.closedBlock);
            const [tx, b] = await Promise.all([orderTx(id, block, true), rpc((p) => p.getBlock(block))]);
            return tx && { id, tx, deliveredAt: b?.timestamp };
          }),
        ),
    );
    const placedTx = shown && (await once(`p${shown.id}`, () => orderTx(shown.id, Number(shown.o.placedBlock))));
    // The public site when one is configured, else wherever this was opened (a local dev server).
    const origin =
      process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
        ? SITE_URL
        : new URL(req.url).origin;

    return Response.json(
      {
        order: shown
          ? {
              id: shown.id,
              title: listing?.title ?? "",
              media: listing?.media ?? null,
              amount6: shown.o.amount.toString(),
              status: STATUS[Number(shown.o.status)],
              placedTx: placedTx ?? null,
              deadline: Number(shown.o.deadline),
            }
          : null,
        qrUrl: open
          ? qrUrl(origin, open.id, deriveCode((await wallet.signMessage(codeMessage(open.o.salt as Hex))) as Hex))
          : null,
        preparing: !open,
        delivered: orders.filter(({ o }) => o.status === 2n).length,
        recent: recent.filter(Boolean),
        demo: true,
      },
      { headers: NO_STORE },
    );
  }, NO_STORE);
}
