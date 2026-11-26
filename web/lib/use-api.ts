"use client";

import { useEffect, useState } from "react";

import { ADDRESSES } from "@/lib/chain/config";
import type { Address, Balances, ListingView, OrderView, SellerView } from "@/lib/types";
import { activeProvider, useWallet } from "@/lib/wallet";

// Client data hooks (BUILD-PLAN B5). Read /api/v1/* (client code never imports lib/chain/read.ts),
// poll every 10 s while the tab is visible, and expose reload() for after a write.

const POLL_MS = 10_000;

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function getJson<T>(url: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store" });
  } catch {
    throw new ApiError(0, "network", "Can't reach Fides right now. Check your connection and try again.");
  }
  const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
  if (!res.ok)
    throw new ApiError(
      res.status,
      body?.error?.code ?? "http",
      body?.error?.message ?? "Fides couldn't load this right now. Try again in a moment.",
    );
  return body as T;
}

// Last good answer per URL, so pages show data at once when you move between them.
const cache = new Map<string, unknown>();

/** Polls `url` (null = idle). `initial` (from a server render) shows until the first answer arrives. */
export function usePoll<T>(url: string | null, initial?: T) {
  const [state, setState] = useState<{ url: string | null; data?: T; error?: ApiError }>({ url, data: initial });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!url) return;
    let alive = true;
    const load = () => {
      if (document.hidden) return;
      getJson<T>(url).then(
        (data) => {
          cache.set(url, data);
          if (alive) setState({ url, data });
        },
        (error: ApiError) => {
          if (alive) setState((s) => ({ url, data: s.url === url ? s.data : undefined, error }));
        },
      );
    };
    load();
    const timer = setInterval(load, POLL_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [url, nonce]);

  const fresh = state.url === url;
  const data = (fresh ? state.data : undefined) ?? (url ? (cache.get(url) as T | undefined) : undefined);
  const error = fresh ? state.error : undefined;
  return { data, error, loading: !!url && data === undefined && !error, reload: () => setNonce((n) => n + 1) };
}

/** What the API answers for an address that never bonded, if it 404s instead of returning zeros. */
export const emptySeller = (address: Address): SellerView => ({
  address,
  name: null,
  bond6: "0",
  locked6: "0",
  free6: "0",
  volume6: "0",
  since: null,
  open: 0,
  delivered: 0,
  claimed: 0,
  refunded: 0,
  profile: {},
});

/** A seller's bond and record, listings and orders. `address` null = idle (no wallet yet). */
export function useSellerData(address: Address | null) {
  const base = address ? `/api/v1/sellers/${address}` : null;
  const seller = usePoll<SellerView>(base);
  const listings = usePoll<ListingView[]>(base && `${base}/listings`);
  const orders = usePoll<{ orders: OrderView[]; total: number }>(base && `${base}/orders?offset=0&limit=100`);

  const missing = seller.error?.status === 404;
  return {
    seller: seller.data ?? (missing && address ? emptySeller(address) : undefined),
    listings: listings.data,
    orders: orders.data?.orders,
    ordersTotal: orders.data?.total ?? 0,
    error: (missing ? undefined : seller.error) ?? listings.error ?? orders.error,
    loading: (seller.loading && !missing) || listings.loading || orders.loading,
    reload: () => {
      seller.reload();
      listings.reload();
      orders.reload();
    },
  };
}

/** The connected wallet's orders as a buyer. */
export function useBuyerOrders(address: Address | null) {
  const r = usePoll<{ orders: OrderView[]; total: number }>(
    address ? `/api/v1/buyers/${address}/orders?offset=0&limit=100` : null,
  );
  return { orders: r.data?.orders, total: r.data?.total ?? 0, error: r.error, loading: r.loading, reload: r.reload };
}

/** One order, live. `initial` comes from the server render of /o/[id]. */
export function useOrder(id: number | null, initial?: OrderView) {
  const r = usePoll<OrderView>(id ? `/api/v1/orders/${id}` : null, initial);
  // The API fills txs; keep the server's txs if a poll answer arrives without them.
  const data = r.data && initial && !r.data.txs ? { ...r.data, txs: initial.txs } : r.data;
  return { order: data, error: r.error, loading: r.loading, reload: r.reload };
}

// --- Wallet balances, read through the connected wallet (no API route for them) --------------------------------

const word = (address: string) => address.toLowerCase().replace(/^0x/, "").padStart(64, "0");

async function readBalances(address: Address): Promise<Balances> {
  const eth = activeProvider();
  if (!eth) throw new Error("No wallet");
  const call = (data: string) =>
    eth.request({ method: "eth_call", params: [{ to: ADDRESSES.qusdc, data }, "latest"] }) as Promise<string>;
  const [wei, bal, allow] = await Promise.all([
    eth.request({ method: "eth_getBalance", params: [address, "latest"] }) as Promise<string>,
    call(`0x70a08231${word(address)}`), // balanceOf(address)
    call(`0xdd62ed3e${word(address)}${word(ADDRESSES.fides)}`), // allowance(owner, Fides)
  ]);
  const n = (hex: string) => (hex && hex !== "0x" ? BigInt(hex).toString() : "0");
  return { qieWei: n(wei), qusdc6: n(bal), allowance6: n(allow) };
}

/** QIE, QUSDC and the QUSDC allowance to Fides for the connected wallet, while it's on the right network. */
export function useBalances() {
  const { address, status } = useWallet();
  const key = status === "connected" && address ? address : null;
  const [state, setState] = useState<{ key: string | null; data?: Balances; error?: string }>({ key: null });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!key) return;
    let alive = true;
    const load = () => {
      if (document.hidden) return;
      readBalances(key).then(
        (data) => alive && setState({ key, data }),
        () => alive && setState((s) => ({ ...s, key, error: "Couldn't read your balances from the wallet." })),
      );
    };
    load();
    const timer = setInterval(load, POLL_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [key, nonce]);

  const fresh = state.key === key;
  return {
    balances: fresh ? state.data : undefined,
    error: fresh ? state.error : undefined,
    reload: () => setNonce((n) => n + 1),
  };
}
