// Chain read layer. SERVER ONLY: server components and API routes import it; client components fetch /api/v1/*.
// Signatures frozen by the lead; Agent A implements. Reads Fides over JSON-RPC with ethers; returns lib/types.ts shapes.

import type { ActivityItem, Address, Balances, ListingView, OrderView, SellerView } from "@/lib/types";

const todo = (name: string): never => {
  throw new Error(`lib/chain/read.ts: ${name} is not implemented yet`);
};

/** `tunde.qie`, `tunde` (.qie assumed) or `0x…` → address + verified .qie name. null = unknown name. */
export async function resolveHandle(handle: string): Promise<{ address: Address; name: string | null } | null> {
  return todo(`resolveHandle(${handle})`);
}

/** A seller's bond and record. Works for any address (all zeros if it never bonded). */
export async function getSellerView(address: Address): Promise<SellerView> {
  return todo(`getSellerView(${address})`);
}

export async function getListingView(id: number): Promise<ListingView | null> {
  return todo(`getListingView(${id})`);
}

/** Every listing of a seller, newest first, inactive ones included. */
export async function getListingViews(seller: Address): Promise<ListingView[]> {
  return todo(`getListingViews(${seller})`);
}

/** One order, with `txs.placed` / `txs.closed` filled from logs. null = no such order. */
export async function getOrderView(id: number): Promise<OrderView | null> {
  return todo(`getOrderView(${id})`);
}

/** A seller's orders, newest first. */
export async function getSellerOrders(
  seller: Address,
  offset = 0,
  limit = 50,
): Promise<{ orders: OrderView[]; total: number }> {
  return todo(`getSellerOrders(${seller}, ${offset}, ${limit})`);
}

/** A buyer's orders, newest first. */
export async function getBuyerOrders(
  buyer: Address,
  offset = 0,
  limit = 50,
): Promise<{ orders: OrderView[]; total: number }> {
  return todo(`getBuyerOrders(${buyer}, ${offset}, ${limit})`);
}

/** Latest Fides events, newest first. */
export async function getActivity(limit = 20): Promise<ActivityItem[]> {
  return todo(`getActivity(${limit})`);
}

/** Native QIE (wei), QUSDC balance and QUSDC allowance to Fides. */
export async function getBalances(address: Address): Promise<Balances> {
  return todo(`getBalances(${address})`);
}
