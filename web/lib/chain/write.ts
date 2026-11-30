"use client";

// Wallet writes (browser only). Every action checks the chain, asks the wallet to sign, waits for the receipt and
// turns contract errors into plain sentences (lib/chain/errors.ts). Uses `activeProvider()` from lib/wallet.ts.

import {
  BrowserProvider,
  Contract,
  Interface,
  JsonRpcProvider,
  type ContractTransactionResponse,
  type Eip1193Provider,
  type JsonRpcSigner,
  type TransactionReceipt,
} from "ethers";
import { ADDRESSES, CHAIN } from "@/lib/chain/config";
import { codeMessage } from "@/lib/code";
import type { Hex, TxResult } from "@/lib/types";
import { activeProvider } from "@/lib/wallet";
import abi from "./abi.json";
import { errorSentence, isRejection } from "./errors";

export interface NewListingInput {
  price6: bigint;
  /** Seconds, 300 .. 60 days. */
  deliveryWindow: number;
  title: string;
  media?: string;
}

export interface PlaceOrderInput {
  listingId: number;
  price6: bigint;
  deliveryWindow: number;
  salt: Hex;
  codeHash: Hex;
}

const ERC20_ABI = [
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
];
const ROUTER_ABI = [
  "function swapETHForExactTokens(uint256 amountOut, address[] path, address to, uint256 deadline) payable returns (uint256[] amounts)",
];
const iface = new Interface(abi);
const q = (v: unknown) => `${(Number(v) / 1e6).toFixed(2)} QUSDC`;
type Fail = Extract<TxResult, { ok: false }>;

/** QIE's public RPC (CORS-open). Reads, gas estimates and receipts go through it, so the app behaves the same in
 *  every wallet: QIE Wallet refuses some dapp-initiated eth_call / eth_estimateGas requests ("missing revert data").
 *  The wallet is only asked to sign and send. */
let pub: JsonRpcProvider | undefined;
const publicRpc = () => (pub ??= new JsonRpcProvider(CHAIN.rpcUrls[0], CHAIN.id, { staticNetwork: true }));

/** QIE's eth_estimateGas can also come in under what a call needs: a QIEDEX swap estimated at 134k ran out of gas
 *  on mainnet (30 Nov 2026), so every write gets a 50 % margin. Unused gas isn't charged beyond QIE's own minimum. */
class PaddedBrowserProvider extends BrowserProvider {
  override async estimateGas(tx: Parameters<BrowserProvider["estimateGas"]>[0]): Promise<bigint> {
    let gas: bigint;
    try {
      gas = await publicRpc().estimateGas(tx);
    } catch (error) {
      // A real revert carries data and becomes a plain sentence; anything else (RPC hiccup): ask the wallet.
      if ((error as { data?: unknown }).data) throw error;
      gas = await super.estimateGas(tx);
    }
    return (gas * 3n) / 2n;
  }

  override async call(tx: Parameters<BrowserProvider["call"]>[0]): Promise<string> {
    return publicRpc().call(tx);
  }

  override async getTransactionReceipt(hash: string) {
    return publicRpc().getTransactionReceipt(hash);
  }
}

/** A signer on the right chain, or the sentence explaining why not. */
async function signer(): Promise<JsonRpcSigner | Fail> {
  const eth = activeProvider();
  if (!eth) return { ok: false, error: "No wallet connected. Connect a wallet first." };
  const provider = new PaddedBrowserProvider(eth as Eip1193Provider);
  provider.pollingInterval = 1_000; // ethers defaults to 4 s; QIE makes a block every ~3.6 s
  try {
    if ((await provider.getNetwork()).chainId !== BigInt(CHAIN.id))
      return { ok: false, error: `Switch your wallet to ${CHAIN.name} first.` };
    return await provider.getSigner();
  } catch (error) {
    return { ok: false, rejected: isRejection(error) || undefined, error: errorSentence(error) };
  }
}

/** Fides events in a receipt, parsed. */
function events(receipt: TransactionReceipt) {
  return receipt.logs
    .filter((l) => l.address.toLowerCase() === ADDRESSES.fides.toLowerCase())
    .map((l) => iface.parseLog(l))
    .filter((e) => e !== null);
}

/** Signs and sends one transaction, waits for the receipt, describes what changed. */
async function send(
  write: (s: JsonRpcSigner) => Promise<ContractTransactionResponse>,
  describe: (receipt: TransactionReceipt) => string[],
): Promise<{ result: TxResult; receipt?: TransactionReceipt }> {
  const s = await signer();
  if ("ok" in s) return { result: s };
  let hash: Hex | undefined;
  // Timed from the signature request: tx.wait() resolves on the first confirmation.
  const sentAt = Date.now();
  const success = (receipt: TransactionReceipt, h: Hex) => ({
    result: { ok: true as const, hash: h, changes: describe(receipt), confirmedMs: Date.now() - sentAt },
    receipt,
  });
  try {
    const tx = await write(s);
    hash = tx.hash as Hex;
    // Wait on QIE's public RPC, not the wallet: QIE Wallet doesn't relay block updates to the page, so a
    // wallet-side tx.wait() never resolves there even though the transaction is mined.
    const receipt = await publicRpc().waitForTransaction(hash, 1, 180_000);
    if (!receipt)
      throw Object.assign(new Error("The network didn't confirm in time. Check the explorer in a minute."), {
        code: "TIMEOUT",
      });
    if (!receipt || receipt.status !== 1)
      throw Object.assign(new Error("The transaction reverted."), { code: "CALL_EXCEPTION" });
    return success(receipt, hash);
  } catch (error) {
    if (isRejection(error))
      return { result: { ok: false, rejected: true, error: "You rejected the transaction in your wallet." } };
    const e = error as {
      code?: string;
      reason?: string;
      receipt?: TransactionReceipt | null;
      replacement?: { hash: string };
    };
    if (e.code === "TRANSACTION_REPLACED") {
      // The user sped the transaction up in the wallet: same call, higher fee. Its receipt is the real one.
      if (e.reason === "repriced" && e.receipt?.status === 1)
        return success(e.receipt, (e.replacement?.hash ?? e.receipt.hash) as Hex);
      hash = (e.replacement?.hash ?? hash) as Hex;
      const why =
        e.reason === "cancelled"
          ? "You cancelled the transaction in your wallet."
          : e.reason === "repriced"
            ? "The sped-up transaction failed on chain."
            : "The transaction was replaced in your wallet, so it didn't go through.";
      return { result: { ok: false, hash, error: why } };
    }
    return { result: { ok: false, hash, error: errorSentence(error) } };
  }
}

const fides = (s: JsonRpcSigner) => new Contract(ADDRESSES.fides, abi, s);

/** Approves Fides to move exactly `amount6` more QUSDC if the allowance is short. null = already enough.
 *  ERC-20 `approve` sets the allowance, so this sets it to exactly `amount6`, the amount the next write spends. */
export async function ensureAllowance(amount6: bigint): Promise<TxResult | null> {
  const s = await signer();
  if ("ok" in s) return s;
  try {
    const token = new Contract(ADDRESSES.qusdc, ERC20_ABI, s);
    const allowance = (await token.allowance(await s.getAddress(), ADDRESSES.fides)) as bigint;
    if (allowance >= amount6) return null;
  } catch (error) {
    return { ok: false, error: errorSentence(error) };
  }
  const { result } = await send(
    (signer) => new Contract(ADDRESSES.qusdc, ERC20_ABI, signer).approve(ADDRESSES.fides, amount6),
    () => [`Approved ${q(amount6)} for Fides`],
  );
  return result;
}

/** personal_sign of codeMessage(salt) in the connected wallet. Returns the signature.
 *  Throws an Error with a plain sentence (and `rejected: true` if the user said no). */
export async function signCodeMessage(salt: Hex): Promise<Hex> {
  const eth = activeProvider();
  if (!eth) throw new Error("No wallet connected. Connect a wallet first.");
  try {
    const s = await new BrowserProvider(eth as Eip1193Provider).getSigner();
    return (await s.signMessage(codeMessage(salt))) as Hex;
  } catch (error) {
    throw Object.assign(new Error(errorSentence(error)), { rejected: isRejection(error) });
  }
}

const closed = (verb: string, money?: (amount: unknown) => string) => (r: TransactionReceipt) =>
  events(r).flatMap((e) =>
    e.name.startsWith("Order") && e.name !== "OrderPlaced"
      ? [`Order #${e.args.orderId} ${verb}`, ...(money ? [money(e.args.amount)] : [])]
      : [],
  );

/** Sends and returns just the TxResult. */
const run = async (...args: Parameters<typeof send>) => (await send(...args)).result;

const bondLine = (event: string, verb: string) => (r: TransactionReceipt) =>
  events(r).flatMap((e) => (e.name === event ? [`${verb} ${q(e.args.amount)}`, `Bond: ${q(e.args.bond)}`] : []));

export const actions = {
  deposit: async (amount6: bigint): Promise<TxResult> =>
    run((s) => fides(s).deposit(amount6), bondLine("BondDeposited", "Deposited")),

  withdraw: async (amount6: bigint): Promise<TxResult> =>
    run((s) => fides(s).withdraw(amount6), bondLine("BondWithdrawn", "Withdrew")),

  /** JSON of SellerProfile, <= 500 bytes. */
  setProfile: async (profile: string): Promise<TxResult> =>
    run(
      (s) => fides(s).setProfile(profile),
      () => ["Shop profile saved"],
    ),

  createListing: async (input: NewListingInput): Promise<TxResult & { listingId?: number }> => {
    const res = await send(
      (s) => fides(s).createListing(input.price6, input.deliveryWindow, input.title, input.media ?? ""),
      (r) =>
        events(r).flatMap((e) =>
          e.name === "ListingCreated"
            ? [`Listing #${e.args.listingId} created: ${e.args.title}, ${q(e.args.price)}`]
            : [],
        ),
    );
    const created = res.receipt && events(res.receipt).find((e) => e.name === "ListingCreated");
    return created ? { ...res.result, listingId: Number(created.args.listingId) } : res.result;
  },

  updateListing: async (id: number, price6: bigint, deliveryWindow: number, active: boolean): Promise<TxResult> =>
    run(
      (s) => fides(s).updateListing(id, price6, deliveryWindow, active),
      () => [`Listing #${id} updated: ${q(price6)}, ${active ? "active" : "paused"}`],
    ),

  placeOrder: async (input: PlaceOrderInput): Promise<TxResult & { orderId?: number }> => {
    const res = await send(
      (s) => fides(s).placeOrder(input.listingId, input.price6, input.deliveryWindow, input.salt, input.codeHash),
      (r) =>
        events(r).flatMap((e) =>
          e.name === "OrderPlaced" ? [`Order #${e.args.orderId} placed`, `Paid ${q(e.args.amount)}`] : [],
        ),
    );
    const placed = res.receipt && events(res.receipt).find((e) => e.name === "OrderPlaced");
    return placed ? { ...res.result, orderId: Number(placed.args.orderId) } : res.result;
  },

  /** `code` = 10-byte hex from lib/code.ts. */
  confirmDelivery: async (orderId: number, code: Hex): Promise<TxResult> =>
    run((s) => fides(s).confirmDelivery(orderId, code), closed("delivered")),

  confirmReceived: async (orderId: number): Promise<TxResult> =>
    run((s) => fides(s).confirmReceived(orderId), closed("delivered")),

  claim: async (orderId: number): Promise<TxResult> =>
    run(
      (s) => fides(s).claim(orderId),
      closed("claimed", (a) => `${q(a)} paid back to you`),
    ),

  /** Stretch S1: buys exactly `amount6` QUSDC with QIE on QIEDEX. `maxQieWei` from GET /api/v1/quote/qie
   *  (quote + 2 %); the router refunds any QIE it didn't need. */
  swapQieForQusdc: async (amount6: bigint, maxQieWei: bigint): Promise<TxResult> =>
    run(
      async (s) =>
        new Contract(ADDRESSES.qiedexRouter, ROUTER_ABI, s).swapETHForExactTokens(
          amount6,
          [ADDRESSES.wqie, ADDRESSES.qusdc],
          await s.getAddress(),
          Math.floor(Date.now() / 1000) + 20 * 60,
          { value: maxQieWei },
        ),
      () => [`Bought ${q(amount6)} on QIEDEX`],
    ),

  refund: async (orderId: number): Promise<TxResult> =>
    run(
      (s) => fides(s).refund(orderId),
      closed("refunded", (a) => `${q(a)} returned to the buyer`),
    ),
};

/** POST /api/relay/confirm: the rider path, no wallet needed. */
export async function relayConfirm(orderId: number, code: Hex): Promise<TxResult> {
  const sentAt = Date.now();
  try {
    const res = await fetch("/api/relay/confirm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderId, code }),
    });
    const body = (await res.json().catch(() => null)) as { hash?: Hex; error?: { message?: string } } | null;
    if (!res.ok || !body?.hash)
      return {
        ok: false,
        error: body?.error?.message ?? "The delivery service is unavailable. Confirm with a wallet instead.",
      };
    return { ok: true, hash: body.hash, changes: [`Order #${orderId} delivered`], confirmedMs: Date.now() - sentAt };
  } catch {
    return { ok: false, error: "Couldn't reach Fides. Check your connection and try again." };
  }
}
