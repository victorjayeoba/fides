// Shapes shared by the chain read layer, the API routes and the pages (BUILD-PLAN §8.1). Frozen: change via the lead.
// Amounts: QUSDC 6-dp integer strings. Times: unix seconds.

export type Address = `0x${string}`;
export type Hex = `0x${string}`;
export type OrderStatus = "open" | "delivered" | "claimed" | "refunded";

export interface SellerProfile {
  about?: string;
  city?: string;
  whatsapp?: string;
  instagram?: string;
}

export interface SellerView {
  address: Address;
  /** Verified .qie name, or null. */
  name: string | null;
  bond6: string;
  locked6: string;
  free6: string;
  volume6: string;
  /** First bond deposit. */
  since: number | null;
  open: number;
  delivered: number;
  claimed: number;
  refunded: number;
  profile: SellerProfile;
}

export interface ListingView {
  id: number;
  seller: Address;
  price6: string;
  deliveryWindow: number;
  active: boolean;
  title: string;
  media: string | null;
  /** Seller's free bond >= price right now. */
  covered: boolean;
}

export interface OrderView {
  id: number;
  listingId: number;
  title: string;
  buyer: Address;
  seller: Address;
  sellerName: string | null;
  amount6: string;
  placedAt: number;
  deadline: number;
  status: OrderStatus;
  /** Open and past the deadline. */
  claimable: boolean;
  salt: Hex;
  codeHash: Hex;
  placedBlock: number;
  closedBlock: number | null;
  /** Only filled on GET /api/v1/orders/:id. */
  txs: { placed?: Hex; closed?: Hex };
}

export type ActivityKind = "bonded" | "withdrawn" | "listed" | "placed" | "delivered" | "claimed" | "refunded";

export interface ActivityItem {
  kind: ActivityKind;
  seller: Address;
  sellerName: string | null;
  orderId?: number;
  amount6?: string;
  at: number;
  tx: Hex;
}

export interface Balances {
  qieWei: string;
  qusdc6: string;
  allowance6: string;
}

export type TxResult =
  | { ok: true; hash: Hex; changes: string[]; confirmedMs?: number }
  | { ok: false; error: string; rejected?: boolean; hash?: Hex };
