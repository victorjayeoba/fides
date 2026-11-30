// Traction: Fides usage read straight from the chain, for /traction and GET /api/v1/traction. SERVER ONLY.
// Every figure comes twice: all wallets, and outside wallets only (anything not in TEAM_WALLETS). Cached 60 s.
import { Contract, Interface, getAddress } from "ethers";
import { ADDRESSES, FIDES_DEPLOY_BLOCK } from "@/lib/chain/config";
import abi from "@/lib/chain/abi.json";
import { rawOrders, rpc } from "@/lib/chain/read";
import { getQiePrice, type QiePrice } from "@/lib/oracle";
import type { Address, Hex, OrderStatus } from "@/lib/types";

/** Our own wallets, used for testing and the demo video. Their activity is shown, but never counted as outside use. */
export const TEAM_WALLETS = [
  "0x1Fd482c2eCa0b72F40e27A0dfFE719bE3c1d285a", // deployer and fee treasury
  "0x802DE18fb4A21D78905e06c91801c43C51e3F7C9", // demo buyer
  "0x4e054F94a9eA0aAa7E852E0cC067940bBbE10218", // relayer (submits riders' delivery codes)
  "0x1E059B273c138dFF627A370228D4a5490792Bc82", // founder's own QIE Wallet (dvpoq63551.qie), demo seller
] as const;
const team = new Set<string>(TEAM_WALLETS.map((a) => a.toLowerCase()));
export const isTeam = (address: string) => team.has(address.toLowerCase());

export interface TractionTotals {
  /** Sellers whose bond is above zero right now. */
  sellers: number;
  /** QUSDC in those bonds right now (6 dp). */
  bonded6: string;
  listings: number;
  orders: number;
  open: number;
  delivered: number;
  claimed: number;
  refunded: number;
  /** Value of every order ever placed (6 dp). */
  volume6: string;
  /** Distinct buyer wallets. */
  buyers: number;
}

export interface TractionOrder {
  id: number;
  title: string;
  amount6: string;
  status: OrderStatus;
  placedAt: number;
  buyer: Address;
  seller: Address;
  /** The placeOrder transaction. */
  tx: Hex;
  /** Placed by one of TEAM_WALLETS. */
  demo: boolean;
}

export interface Traction {
  all: TractionTotals;
  /** Sellers, bonds and listings by the seller's wallet; orders and buyers by the buyer's wallet. */
  outside: TractionTotals;
  team: TractionTotals;
  /** Newest first. */
  orders: TractionOrder[];
  /** QIE/USD from the QIE Oracle; null if it couldn't be read. */
  qie: Pick<QiePrice, "usd" | "updatedAt"> | null;
  contract: Address;
  fromBlock: number;
  toBlock: number;
  /** Unix seconds when this was read. */
  readAt: number;
}

const iface = new Interface(abi);
const TOPICS = ["BondDeposited", "ListingCreated", "OrderPlaced"].map((e) => iface.getEvent(e)!.topicHash);
const CHUNK = 9_999; // blocks per eth_getLogs (QIE allows 10,000)
const STATUS: OrderStatus[] = ["open", "open", "delivered", "claimed", "refunded"]; // index = Status enum, as in read.ts
const TTL_MS = 60_000;

type Seller = { address: string; bond: bigint };
type Listing = { id: number; seller: string; title: string };
function totals(sellers: Seller[], listings: Listing[], orders: TractionOrder[]): TractionTotals {
  const count = (s: OrderStatus) => orders.filter((o) => o.status === s).length;
  const bonded = sellers.filter((s) => s.bond > 0n);
  return {
    sellers: bonded.length,
    bonded6: bonded.reduce((t, s) => t + s.bond, 0n).toString(),
    listings: listings.length,
    orders: orders.length,
    open: count("open"),
    delivered: count("delivered"),
    claimed: count("claimed"),
    refunded: count("refunded"),
    volume6: orders.reduce((t, o) => t + BigInt(o.amount6), 0n).toString(),
    buyers: new Set(orders.map((o) => o.buyer)).size,
  };
}

async function read(): Promise<Traction> {
  const toBlock = await rpc((p) => p.getBlockNumber());
  // ponytail: one getLogs per 9,999 blocks since deploy, all at once; add an indexer once that's hundreds of calls.
  const ranges: [number, number][] = [];
  for (let from = FIDES_DEPLOY_BLOCK; from <= toBlock; from += CHUNK)
    ranges.push([from, Math.min(from + CHUNK - 1, toBlock)]);
  const logs = (
    await Promise.all(
      ranges.map(([fromBlock, to]) =>
        rpc((p) => p.getLogs({ address: ADDRESSES.fides, fromBlock, toBlock: to, topics: [TOPICS] })),
      ),
    )
  ).flat();

  const sellerSet = new Set<string>();
  const listings: Listing[] = [];
  const placed: { id: number; listingId: number; tx: Hex }[] = [];
  for (const log of logs) {
    const ev = iface.parseLog(log)!;
    if (ev.name === "BondDeposited") sellerSet.add(getAddress(ev.args.seller));
    else if (ev.name === "ListingCreated")
      listings.push({ id: Number(ev.args.listingId), seller: getAddress(ev.args.seller), title: ev.args.title });
    else
      placed.push({
        id: Number(ev.args.orderId),
        listingId: Number(ev.args.listingId),
        tx: log.transactionHash as Hex,
      });
  }

  const sellerList = [...sellerSet];
  const ids = placed.map((o) => o.id);
  const batches: number[][] = [];
  for (let i = 0; i < ids.length; i += 100) batches.push(ids.slice(i, i + 100));
  const [bonds, raw, qie] = await Promise.all([
    Promise.all(
      sellerList.map(
        (s) => rpc((p) => new Contract(ADDRESSES.fides, abi, p).getSeller(s)) as Promise<[{ bond: bigint }]>,
      ),
    ),
    Promise.all(batches.map(rawOrders)).then((r) => r.flat()),
    getQiePrice().then(
      ({ usd, updatedAt }) => ({ usd, updatedAt }),
      () => null,
    ),
  ]);

  const sellers = sellerList.map((address, i) => ({ address, bond: bonds[i][0].bond }));
  const title = new Map(listings.map((l) => [l.id, l.title]));
  const orders: TractionOrder[] = placed
    .map(({ id, listingId, tx }, i) => {
      const o = raw[i];
      const buyer = getAddress(o.buyer) as Address;
      return {
        id,
        title: title.get(listingId) ?? `Listing #${listingId}`,
        amount6: o.amount.toString(),
        status: STATUS[Number(o.status)],
        placedAt: Number(o.placedAt),
        buyer,
        seller: getAddress(o.seller) as Address,
        tx,
        demo: isTeam(buyer),
      };
    })
    .reverse();

  const side = (mine: boolean) =>
    totals(
      sellers.filter((s) => isTeam(s.address) === mine),
      listings.filter((l) => isTeam(l.seller) === mine),
      orders.filter((o) => o.demo === mine),
    );
  return {
    all: totals(sellers, listings, orders),
    outside: side(false),
    team: side(true),
    orders,
    qie,
    contract: ADDRESSES.fides,
    fromBlock: FIDES_DEPLOY_BLOCK,
    toBlock,
    readAt: Math.floor(Date.now() / 1000),
  };
}

let cache: { until: number; data: Promise<Traction> } | null = null;

/** Every Fides total, all wallets and outside wallets only, plus every order. */
export function getTraction(): Promise<Traction> {
  if (!cache || cache.until < Date.now()) {
    const data = read();
    cache = { until: Date.now() + TTL_MS, data };
    data.catch(() => cache?.data === data && (cache = null)); // don't cache a failure
  }
  return cache.data;
}
