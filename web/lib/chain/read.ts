// Chain read layer. SERVER ONLY: server components and API routes import it; client components fetch /api/v1/*.
// Reads Fides over JSON-RPC with ethers and returns lib/types.ts shapes. Multicall3 isn't on QIE, so batches go
// through the contract's own batch views, and ethers groups same-tick calls into one JSON-RPC batch (QIE accepts them).

import https from "node:https";
import { Contract, FetchRequest, Interface, JsonRpcProvider, getAddress, isAddress, type Log } from "ethers";
import { ADDRESSES, CHAIN, FIDES_DEPLOY_BLOCK } from "@/lib/chain/config";
import { lookupNameSafe, normalizeName, resolveName } from "@/lib/names";
import type {
  ActivityItem,
  ActivityKind,
  Address,
  Balances,
  Hex,
  ListingView,
  OrderStatus,
  OrderView,
  SellerProfile,
  SellerView,
} from "@/lib/types";
import abi from "./abi.json";

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
];
const iface = new Interface(abi);
const LOG_CHUNK = 9_999; // QIE's eth_getLogs allows at most 10,000 blocks per call
const MAX_CHUNKS = 200; // ponytail: ~2M blocks (~80 days on QIE) per activity scan; add an indexer if history matters
const STATUS: OrderStatus[] = ["open", "open", "delivered", "claimed", "refunded"]; // index = Status enum (0 = None)
const ZERO = "0x0000000000000000000000000000000000000000";
const addr = (a: string) => getAddress(a) as Address;

// ── provider with fallback ────────────────────────────────────────────────────────────────────

// IPv4 only: the QIE RPC hosts can take 4-10 s to answer AAAA lookups, which stalls every new connection.
const ipv4 = new https.Agent({ keepAlive: true, family: 4 });
const providers = CHAIN.rpcUrls.map((url) => {
  const req = new FetchRequest(url);
  req.timeout = 15_000;
  if (url.startsWith("https:")) req.getUrlFunc = FetchRequest.createGetUrlFunc({ agent: ipv4 });
  return new JsonRpcProvider(req, CHAIN.id, { staticNetwork: true });
});
let current = 0;

/** Runs `fn` on the current RPC; on a network-level failure moves on to the next URL. Reverts are not retried. */
export async function rpc<T>(fn: (p: JsonRpcProvider) => Promise<T>): Promise<T> {
  let last: unknown;
  for (let i = 0; i < providers.length; i++) {
    const idx = (current + i) % providers.length;
    try {
      const out = await fn(providers[idx]);
      current = idx;
      return out;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "CALL_EXCEPTION" || code === "INVALID_ARGUMENT" || code === "BAD_DATA") throw error;
      last = error;
    }
  }
  throw last;
}

/** The RPC that last answered. For /api/health and the relayer. */
export const readProvider = () => providers[current];

const fidesOn = (p: JsonRpcProvider) => new Contract(ADDRESSES.fides, abi, p);

type RawSeller = {
  bond: bigint;
  locked: bigint;
  volume: bigint;
  since: bigint;
  open: bigint;
  delivered: bigint;
  claimed: bigint;
  refunded: bigint;
};
type RawListing = {
  seller: string;
  price: bigint;
  deliveryWindow: bigint;
  active: boolean;
  title: string;
  media: string;
};
type RawOrder = {
  buyer: string;
  amount: bigint;
  seller: string;
  listingId: bigint;
  placedAt: bigint;
  deadline: bigint;
  status: bigint;
  placedBlock: bigint;
  closedBlock: bigint;
  salt: string;
  codeHash: string;
};

/** Raw order structs by ID (unknown IDs come back with status 0). */
export const rawOrders = (ids: number[]) => rpc((p) => fidesOn(p).getOrders(ids)) as Promise<RawOrder[]>;

// ── handles and sellers ───────────────────────────────────────────────────────────────────────

/** `tunde.qie`, `tunde` (.qie assumed) or `0x…` → address + verified .qie name. null = unknown name.
 *  Throws if the name service is down and the handle is a name; an address handle just gets name null. */
export async function resolveHandle(handle: string): Promise<{ address: Address; name: string | null } | null> {
  let h = handle.trim();
  try {
    h = decodeURIComponent(h);
  } catch {
    // not URI-encoded
  }
  if (isAddress(h)) return { address: addr(h), name: await lookupNameSafe(h) };
  const name = normalizeName(h);
  if (!name) return null;
  const address = await resolveName(name);
  return address ? { address, name } : null;
}

function parseProfile(json: string): SellerProfile {
  try {
    const raw = JSON.parse(json) as Record<string, unknown>;
    const out: SellerProfile = {};
    for (const key of ["about", "city", "whatsapp", "instagram"] as const) {
      const v = raw?.[key];
      if (typeof v === "string" && v.trim()) out[key] = v.trim();
    }
    return out;
  } catch {
    return {};
  }
}

async function rawSeller(address: string) {
  const [s, free, profile] = (await rpc((p) => fidesOn(p).getSeller(address))) as [RawSeller, bigint, string];
  return { s, free, profile };
}

/** A seller's bond and record. Works for any address (all zeros if it never bonded). */
export async function getSellerView(address: Address): Promise<SellerView> {
  const [{ s, free, profile }, name] = await Promise.all([rawSeller(address), lookupNameSafe(address)]);
  return {
    address: addr(address),
    name,
    bond6: s.bond.toString(),
    locked6: s.locked.toString(),
    free6: free.toString(),
    volume6: s.volume.toString(),
    since: s.since ? Number(s.since) : null,
    open: Number(s.open),
    delivered: Number(s.delivered),
    claimed: Number(s.claimed),
    refunded: Number(s.refunded),
    profile: parseProfile(profile),
  };
}

// ── listings ──────────────────────────────────────────────────────────────────────────────────

const toListing = (id: number, l: RawListing, free: bigint): ListingView => ({
  id,
  seller: addr(l.seller),
  price6: l.price.toString(),
  deliveryWindow: Number(l.deliveryWindow),
  active: l.active,
  title: l.title,
  media: l.media || null,
  covered: free >= l.price,
});

const rawListing = (id: number) => rpc((p) => fidesOn(p).getListing(id)) as Promise<RawListing>;

export async function getListingView(id: number): Promise<ListingView | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  const l = await rawListing(id);
  if (l.seller === ZERO) return null;
  const { free } = await rawSeller(l.seller);
  return toListing(id, l, free);
}

/** A seller's listings, newest first, inactive ones included. Only the newest 100 are read. */
export async function getListingViews(seller: Address): Promise<ListingView[]> {
  const [ids, { free }] = await Promise.all([
    rpc((p) => fidesOn(p).listingsOf(seller)) as Promise<bigint[]>,
    rawSeller(seller),
  ]);
  const newest = [...ids].reverse().slice(0, 100).map(Number); // ponytail: cap; page through listingsOf if a seller needs more
  const listings = await Promise.all(newest.map(rawListing));
  return listings.map((l, i) => toListing(newest[i], l, free));
}

// ── orders ────────────────────────────────────────────────────────────────────────────────────

async function chainNow(): Promise<number> {
  // A local chain may be time-travelled ahead of the wall clock; QIE's latest block is a few seconds behind it.
  const block = await rpc((p) => p.getBlock("latest"));
  return Math.max(block?.timestamp ?? 0, Math.floor(Date.now() / 1000));
}

/** Orders by ID, in the order given; unknown IDs are dropped. */
async function getOrderViews(ids: number[]): Promise<OrderView[]> {
  if (!ids.length) return [];
  const [raw, now] = await Promise.all([rawOrders(ids), chainNow()]);
  const known = raw.map((o, i) => ({ o, id: ids[i] })).filter(({ o }) => o.status !== 0n);
  const listingIds = [...new Set(known.map(({ o }) => Number(o.listingId)))];
  const sellers = [...new Set(known.map(({ o }) => o.seller))];
  const [titles, names] = await Promise.all([
    Promise.all(listingIds.map(async (id) => [id, (await rawListing(id)).title] as const)),
    Promise.all(sellers.map(async (s) => [s, await lookupNameSafe(s)] as const)),
  ]);
  const title = new Map(titles);
  const name = new Map(names);
  return known.map(({ o, id }) => {
    const status = STATUS[Number(o.status)];
    return {
      id,
      listingId: Number(o.listingId),
      title: title.get(Number(o.listingId)) ?? "",
      buyer: addr(o.buyer),
      seller: addr(o.seller),
      sellerName: name.get(o.seller) ?? null,
      amount6: o.amount.toString(),
      placedAt: Number(o.placedAt),
      deadline: Number(o.deadline),
      status,
      claimable: status === "open" && now > Number(o.deadline),
      salt: o.salt as Hex,
      codeHash: o.codeHash as Hex,
      placedBlock: Number(o.placedBlock),
      closedBlock: o.closedBlock ? Number(o.closedBlock) : null,
      txs: {},
    };
  });
}

const orderTopic = (id: number) => "0x" + BigInt(id).toString(16).padStart(64, "0");
const PLACED_TOPIC = iface.getEvent("OrderPlaced")!.topicHash;
const CLOSE_TOPICS = ["OrderDelivered", "OrderClaimed", "OrderRefunded"].map((e) => iface.getEvent(e)!.topicHash);

async function txAt(block: number, topic0: string | string[], id: number): Promise<Hex | undefined> {
  const logs = await rpc((p) =>
    p.getLogs({ address: ADDRESSES.fides, fromBlock: block, toBlock: block, topics: [topic0, orderTopic(id)] }),
  );
  return logs[0]?.transactionHash as Hex | undefined;
}

/** The transaction that placed an order (or closed it, with `closed`), from the logs of that block. */
export const orderTx = (id: number, block: number, closed = false) =>
  txAt(block, closed ? CLOSE_TOPICS : PLACED_TOPIC, id);

/** One order, with `txs.placed` / `txs.closed` filled from logs. null = no such order. */
export async function getOrderView(id: number): Promise<OrderView | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  const [order] = await getOrderViews([id]);
  if (!order) return null;
  const [placed, closed] = await Promise.all([
    txAt(order.placedBlock, PLACED_TOPIC, id),
    order.closedBlock ? txAt(order.closedBlock, CLOSE_TOPICS, id) : undefined,
  ]);
  order.txs = { placed, closed };
  return order;
}

const clampLimit = (n: number) => Math.min(Math.max(Math.floor(n) || 0, 1), 100);
const clampOffset = (n: number) => Math.max(Math.floor(n) || 0, 0);

async function orderIds(method: "ordersOfSeller" | "ordersOfBuyer", who: Address, offset: number, limit: number) {
  const [ids, total] = (await rpc((p) => fidesOn(p)[method](who, clampOffset(offset), clampLimit(limit)))) as [
    bigint[],
    bigint,
  ];
  return { ids: ids.map(Number), total: Number(total) };
}

async function page(method: "ordersOfSeller" | "ordersOfBuyer", who: Address, offset: number, limit: number) {
  const { ids, total } = await orderIds(method, who, offset, limit);
  return { orders: await getOrderViews(ids), total };
}

/** A buyer's order IDs, newest first (at most 100 per call), and how many there are. */
export const buyerOrderIds = (buyer: Address, offset = 0, limit = 100) =>
  orderIds("ordersOfBuyer", buyer, offset, limit);

/** A seller's orders, newest first. */
export async function getSellerOrders(
  seller: Address,
  offset = 0,
  limit = 50,
): Promise<{ orders: OrderView[]; total: number }> {
  return page("ordersOfSeller", seller, offset, limit);
}

/** A buyer's orders, newest first. */
export async function getBuyerOrders(
  buyer: Address,
  offset = 0,
  limit = 50,
): Promise<{ orders: OrderView[]; total: number }> {
  return page("ordersOfBuyer", buyer, offset, limit);
}

// ── activity ──────────────────────────────────────────────────────────────────────────────────

const KINDS: Record<string, ActivityKind> = {
  BondDeposited: "bonded",
  BondWithdrawn: "withdrawn",
  ListingCreated: "listed",
  OrderPlaced: "placed",
  OrderDelivered: "delivered",
  OrderClaimed: "claimed",
  OrderRefunded: "refunded",
};
const ACTIVITY_TOPICS = Object.keys(KINDS).map((e) => iface.getEvent(e)!.topicHash);

/** Latest Fides events, newest first. Scans back from the newest block in 9,999-block chunks to the deploy block. */
export async function getActivity(limit = 20): Promise<ActivityItem[]> {
  const latest = await rpc((p) => p.getBlockNumber());
  const logs: Log[] = [];
  for (let to = latest, n = 0; to >= FIDES_DEPLOY_BLOCK && logs.length < limit && n < MAX_CHUNKS; n++) {
    const from = Math.max(to - LOG_CHUNK, FIDES_DEPLOY_BLOCK);
    const chunk = await rpc((p) =>
      p.getLogs({ address: ADDRESSES.fides, fromBlock: from, toBlock: to, topics: [ACTIVITY_TOPICS] }),
    );
    logs.push(...chunk.reverse()); // newest first
    to = from - 1;
  }
  const picked = logs.slice(0, limit).map((log) => ({ log, ev: iface.parseLog(log)! }));

  // OrderDelivered carries no amount, so read it from the orders.
  const deliveredIds = picked.filter(({ ev }) => ev.name === "OrderDelivered").map(({ ev }) => Number(ev.args.orderId));
  const blocks = [...new Set(picked.map(({ log }) => log.blockNumber))];
  const [delivered, times] = await Promise.all([
    deliveredIds.length ? rawOrders(deliveredIds) : Promise.resolve([] as RawOrder[]),
    Promise.all(blocks.map(async (b) => [b, (await rpc((p) => p.getBlock(b)))?.timestamp ?? 0] as const)),
  ]);
  const deliveredAmount = new Map(deliveredIds.map((id, i) => [id, delivered[i].amount] as const));
  const at = new Map(times);

  const items = picked.map(({ log, ev }): ActivityItem => {
    const a = ev.args;
    const kind = KINDS[ev.name];
    const orderId = ev.name.startsWith("Order") ? Number(a.orderId) : undefined;
    const amount: bigint | undefined =
      kind === "listed" ? a.price : kind === "delivered" ? deliveredAmount.get(orderId!) : a.amount;
    return {
      kind,
      seller: addr(a.seller as string),
      sellerName: null,
      orderId,
      amount6: amount?.toString(),
      at: at.get(log.blockNumber) ?? 0,
      tx: log.transactionHash as Hex,
    };
  });
  const sellers = [...new Set(items.map((i) => i.seller))];
  const names = new Map(await Promise.all(sellers.map(async (s) => [s, await lookupNameSafe(s)] as const)));
  for (const item of items) item.sellerName = names.get(item.seller) ?? null;
  return items;
}

// ── balances ──────────────────────────────────────────────────────────────────────────────────

/** Native QIE (wei), QUSDC balance and QUSDC allowance to Fides. */
export async function getBalances(address: Address): Promise<Balances> {
  const [qieWei, qusdc6, allowance6] = await rpc((p) => {
    const token = new Contract(ADDRESSES.qusdc, ERC20_ABI, p);
    return Promise.all([
      p.getBalance(address),
      token.balanceOf(address) as Promise<bigint>,
      token.allowance(address, ADDRESSES.fides) as Promise<bigint>,
    ]);
  });
  return { qieWei: qieWei.toString(), qusdc6: qusdc6.toString(), allowance6: allowance6.toString() };
}

// ── fee ───────────────────────────────────────────────────────────────────────────────────────

let feeBps: Promise<number> | null = null;

/** The platform fee in basis points (100 = 1 %). Immutable in the contract, so read once per server process. */
export function getFeeBps(): Promise<number> {
  feeBps ??= rpc((p) => fidesOn(p).feeBps() as Promise<bigint>).then(Number);
  feeBps.catch(() => (feeBps = null)); // don't cache a failure
  return feeBps;
}
