import { cache } from "react";

import { getListingViews, getSellerOrders, getSellerView, resolveHandle } from "@/lib/chain/read";
import type { Address, ListingView, OrderView, SellerView } from "@/lib/types";

export type SellerPage =
  | { kind: "unknown"; handle: string }
  | { kind: "lookup-down"; handle: string }
  | { kind: "error"; handle: string }
  | { kind: "ok"; handle: string; seller: SellerView; listings: ListingView[]; recent: OrderView[]; nameDown: boolean };

const isAddress = (h: string) => /^0x[0-9a-f]{40}$/.test(h);

/** `tunde.qie`, `tunde` or `0x…` → everything the seller page and its link preview need. Cached per request. */
export const loadSeller = cache(async (raw: string): Promise<SellerPage> => {
  const handle = decodeURIComponent(raw).trim().toLowerCase();
  let resolved: { address: Address; name: string | null } | null;
  let nameDown = false;
  try {
    resolved = await resolveHandle(handle);
  } catch {
    // QIE's name service is down. An address still works without it.
    if (!isAddress(handle)) return { kind: "lookup-down", handle };
    resolved = { address: handle as Address, name: null };
    nameDown = true;
  }
  if (!resolved) return { kind: "unknown", handle };

  try {
    const [seller, listings, recent] = await Promise.all([
      getSellerView(resolved.address),
      getListingViews(resolved.address),
      getSellerOrders(resolved.address, 0, 8),
    ]);
    return {
      kind: "ok",
      handle,
      seller: { ...seller, name: seller.name ?? resolved.name },
      listings: listings.filter((l) => l.active),
      recent: recent.orders,
      nameDown,
    };
  } catch (error) {
    console.error("[seller page]", error instanceof Error ? error.message : error);
    return { kind: "error", handle };
  }
});
