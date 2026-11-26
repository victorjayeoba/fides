// Every Fides error as a plain sentence (BUILD-PLAN §8). Used by wallet writes and the relayer.

import { Interface } from "ethers";
import abi from "./abi.json";

// Fides's ABI plus the OpenZeppelin 5 token errors QUSDC transfers can bubble up.
const fides = new Interface([
  ...abi,
  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
  "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
]);
const qusdc = (v: unknown) => `${(Number(v) / 1e6).toFixed(2)} QUSDC`;

export function explain(name: string, args: readonly unknown[] = []): string {
  switch (name) {
    case "ZeroAmount":
      return "Enter an amount above zero.";
    case "ExceedsFree":
      return `You can withdraw at most ${qusdc(args[0])} right now. The rest of your bond covers open orders.`;
    case "BadPrice":
      return "The price must be at least 0.10 QUSDC.";
    case "BadWindow":
      return "The delivery window must be between 5 minutes and 60 days.";
    case "TextTooLong":
      return "The text is too long: titles are 1 to 80 characters, image links up to 200, the shop profile up to 500.";
    case "UnknownListing":
      return "This listing doesn't exist.";
    case "UnknownOrder":
      return "This order doesn't exist.";
    case "NotSeller":
      return "Only the seller can do this.";
    case "NotBuyer":
      return "Only the buyer who paid for this order can do this.";
    case "ListingInactive":
      return "The seller has paused this listing.";
    case "TermsChanged":
      return "The seller changed the price or delivery time a moment ago. Reload the page to see the new terms.";
    case "OwnListing":
      return "You can't buy your own listing.";
    case "NotCovered":
      return "This seller's bond is fully used by open orders right now. Try again later, or ask them to top it up.";
    case "BadCodeHash":
      return "The delivery code is missing. Create your delivery code, then pay.";
    case "NotOpen":
      return "This order is already closed. Reload to see its status.";
    case "WrongCode":
      return "That delivery code doesn't match this order. Check the code and try again.";
    case "TooEarly":
      return `You can claim once the delivery deadline has passed (${new Date(Number(args[0]) * 1000).toUTCString()}).`;
    case "CodeUsed":
      return "This delivery code already belongs to another order. Create a new delivery code, then pay.";
    case "FeeTooHigh":
      return "The platform fee can be at most 2 %.";
    case "ReentrancyGuardReentrantCall":
      return "The contract refused a nested call.";
    case "ERC20InsufficientBalance":
      return "Not enough QUSDC in this wallet.";
    case "ERC20InsufficientAllowance":
      return "Fides isn't approved to move that much QUSDC yet. Approve it first.";
    case "SafeERC20FailedOperation":
      return "A QUSDC transfer failed. Check your QUSDC balance and approval.";
    case "Error": {
      // require(...) strings, e.g. from an older ERC-20
      const text = String(args[0] ?? "");
      if (/EXCESSIVE_INPUT_AMOUNT/.test(text))
        return "The QIE price moved more than 2 %. Get a new quote and try again.";
      if (/EXPIRED/.test(text)) return "The swap took too long and expired. Try again.";
      if (/INSUFFICIENT_LIQUIDITY/.test(text)) return "QIEDEX doesn't have enough QUSDC for that amount right now.";
      if (/balance/i.test(text)) return "Not enough QUSDC in this wallet.";
      if (/allowance/i.test(text)) return "Fides isn't approved to move that much QUSDC yet. Approve it first.";
      return `The transaction was rejected: ${text}`;
    }
    default:
      return `The contract rejected the transaction (${name}).`;
  }
}

/** Revert data (0x + selector …) → sentence, or undefined if it isn't a known error. */
export function decodeRevert(data: unknown): string | undefined {
  if (typeof data !== "string" || !/^0x[0-9a-f]{8}/i.test(data)) return undefined;
  try {
    const parsed = fides.parseError(data);
    return parsed ? explain(parsed.name, parsed.args) : undefined;
  } catch {
    return undefined;
  }
}

type AnyError = {
  code?: unknown;
  shortMessage?: string;
  message?: string;
  data?: unknown;
  revert?: { name: string; args: readonly unknown[] } | null;
  info?: { error?: { code?: unknown; data?: unknown; message?: string } };
  error?: { code?: unknown; data?: unknown; message?: string };
};

export const isRejection = (err: unknown) => {
  const e = err as AnyError;
  return e?.code === "ACTION_REJECTED" || e?.code === 4001 || e?.info?.error?.code === 4001 || e?.error?.code === 4001;
};

/** Any ethers / wallet error → one plain sentence. */
export function errorSentence(err: unknown): string {
  const e = (err ?? {}) as AnyError;
  if (isRejection(e)) return "You rejected the request in your wallet.";
  return (
    (e.revert ? explain(e.revert.name, e.revert.args) : undefined) ??
    decodeRevert(e.data) ??
    decodeRevert(e.info?.error?.data) ??
    decodeRevert(e.error?.data) ??
    (e.code === "INSUFFICIENT_FUNDS" ? "Not enough QIE in this wallet to pay the network fee." : undefined) ??
    e.shortMessage ??
    e.message ??
    "The transaction failed."
  );
}
