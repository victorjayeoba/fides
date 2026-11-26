"use client";

import { createContext, useContext } from "react";

import type { Address, Balances, ListingView, SellerView } from "@/lib/types";
import { useBalances, useSellerData } from "@/lib/use-api";

type Dashboard = ReturnType<typeof useSellerData> & {
  address: Address;
  balances?: Balances;
  reloadBalances: () => void;
};

const Ctx = createContext<Dashboard | null>(null);

/** One set of polls for every dashboard page: the connected seller's record, listings, orders and balances. */
export function SellerProvider({ address, children }: { address: Address; children: React.ReactNode }) {
  const data = useSellerData(address);
  const { balances, reload: reloadBalances } = useBalances();
  return <Ctx.Provider value={{ ...data, address, balances, reloadBalances }}>{children}</Ctx.Provider>;
}

export function useDashboard(): Dashboard {
  const value = useContext(Ctx);
  if (!value) throw new Error("useDashboard() outside the dashboard shell");
  return value;
}

/** At least this much QIE for network fees (0.01 QIE covers about 50 orders at today's gas). */
export const MIN_FEE_WEI = 10n ** 16n;

export interface SetupState {
  fees: boolean;
  name: boolean;
  qusdc: boolean;
  bonded: boolean;
  listed: boolean;
  done: number;
  total: number;
}

/** Setup checks past "wallet connected, on QIE" (the shell already guarantees those two). */
export function setupState(seller?: SellerView, listings?: ListingView[], balances?: Balances): SetupState {
  const bonded = !!seller && BigInt(seller.bond6) > 0n;
  const s = {
    fees: !!balances && BigInt(balances.qieWei) >= MIN_FEE_WEI,
    name: !!seller?.name,
    qusdc: bonded || (!!balances && BigInt(balances.qusdc6) > 0n),
    bonded,
    listed: !!listings && listings.length > 0,
  };
  const checks = [true, true, s.fees, s.name, s.qusdc, s.bonded, s.listed];
  return { ...s, done: checks.filter(Boolean).length, total: checks.length };
}
