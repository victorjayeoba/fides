"use client";

// Wallet writes (browser only). Signatures frozen by the lead; Agent A implements.
// Every action checks the chain, asks the wallet to sign, waits for the receipt and turns contract errors into
// plain sentences (lib/chain/errors.ts). Uses `activeProvider()` from lib/wallet.ts (Agent B).

import type { Hex, TxResult } from "@/lib/types";

const todo = (name: string): never => {
  throw new Error(`lib/chain/write.ts: ${name} is not implemented yet`);
};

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

/** Approves Fides to move exactly `amount6` more QUSDC if the allowance is short. null = already enough. */
export async function ensureAllowance(amount6: bigint): Promise<TxResult | null> {
  return todo(`ensureAllowance(${amount6})`);
}

/** personal_sign of codeMessage(salt) in the connected wallet. Returns the signature. */
export async function signCodeMessage(salt: Hex): Promise<Hex> {
  return todo(`signCodeMessage(${salt})`);
}

export const actions = {
  deposit: async (amount6: bigint): Promise<TxResult> => todo(`deposit(${amount6})`),
  withdraw: async (amount6: bigint): Promise<TxResult> => todo(`withdraw(${amount6})`),
  /** JSON of SellerProfile, <= 500 bytes. */
  setProfile: async (profile: string): Promise<TxResult> => todo(`setProfile(${profile.length} bytes)`),
  createListing: async (input: NewListingInput): Promise<TxResult & { listingId?: number }> =>
    todo(`createListing(${input.title})`),
  updateListing: async (id: number, price6: bigint, deliveryWindow: number, active: boolean): Promise<TxResult> =>
    todo(`updateListing(${id}, ${price6}, ${deliveryWindow}, ${active})`),
  placeOrder: async (input: PlaceOrderInput): Promise<TxResult & { orderId?: number }> =>
    todo(`placeOrder(${input.listingId})`),
  /** `code` = 10-byte hex from lib/code.ts. */
  confirmDelivery: async (orderId: number, code: Hex): Promise<TxResult> => todo(`confirmDelivery(${orderId}, ${code})`),
  confirmReceived: async (orderId: number): Promise<TxResult> => todo(`confirmReceived(${orderId})`),
  claim: async (orderId: number): Promise<TxResult> => todo(`claim(${orderId})`),
  refund: async (orderId: number): Promise<TxResult> => todo(`refund(${orderId})`),
};

/** POST /api/relay/confirm: the rider path, no wallet needed. */
export async function relayConfirm(orderId: number, code: Hex): Promise<TxResult> {
  return todo(`relayConfirm(${orderId}, ${code})`);
}
