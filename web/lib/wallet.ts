"use client";

import { useSyncExternalStore } from "react";

import { CHAIN } from "@/lib/chain/config";
import type { Address } from "@/lib/types";

// Real EIP-1193 wallet (MetaMask) for live mode. Pure store, no dashboard imports, so session.ts and live.ts
// can both read it without a cycle.

export type WalletStatus = "no-wallet" | "disconnected" | "connecting" | "wrong-network" | "connected";

export interface Eip1193 {
  request(args: { method: string; params?: unknown[] | Record<string, unknown> }): Promise<unknown>;
  on?(event: string, fn: (...args: never[]) => void): void;
}

export interface WalletState {
  status: WalletStatus;
  address: Address | null;
  /** The wallet picker dialog is open. */
  pickerOpen: boolean;
  /** MetaMask's own icon (data URI) from its EIP-6963 announcement, when installed. */
  icon: string | null;
}

// Latera supports MetaMask only. Other extensions (HashPack, Coinbase, Brave…) can overwrite window.ethereum,
// so find MetaMask through EIP-6963 announcements and fall back to window.ethereum only if it is MetaMask.
const METAMASK_RDNS = ["io.metamask", "io.metamask.flask"];
let announced: { provider: Eip1193; icon: string } | null = null;

export const ethereum = (): Eip1193 | undefined => {
  if (typeof window === "undefined") return undefined;
  if (announced) return announced.provider;
  const injected = (window as unknown as { ethereum?: Eip1193 & { isMetaMask?: boolean } }).ethereum;
  return injected?.isMetaMask ? injected : undefined;
};

/** Frozen export used by lib/chain/write.ts: the EIP-1193 provider of the wallet the user connected. */
export const activeProvider = (): Eip1193 | undefined => ethereum();

const OPT_OUT = "latera.wallet.disconnected";
// The server can't see the wallet: render "connecting" until the browser has checked.
const SERVER: WalletState = { status: "connecting", address: null, pickerOpen: false, icon: null };

let state: WalletState = SERVER;
let chainId: string | null = null;
let started = false;
let discovered = false;
const listeners = new Set<() => void>();

function set(next: Partial<WalletState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

const statusFor = (address: Address | null): WalletStatus =>
  !address ? "disconnected" : chainId?.toLowerCase() === CHAIN.hexId ? "connected" : "wrong-network";

function optedOut() {
  try {
    return window.localStorage.getItem(OPT_OUT) === "1";
  } catch {
    return false;
  }
}

function setOptOut(on: boolean) {
  try {
    if (on) window.localStorage.setItem(OPT_OUT, "1");
    else window.localStorage.removeItem(OPT_OUT);
  } catch {
    // storage blocked: the choice lasts for this page view
  }
}

async function adopt(accounts: unknown) {
  const eth = ethereum();
  const first = Array.isArray(accounts) && typeof accounts[0] === "string" ? accounts[0] : null;
  if (eth && first) chainId = (await eth.request({ method: "eth_chainId" })) as string;
  const address = first ? (first.toLowerCase() as Address) : null;
  set({ address, status: statusFor(address) });
}

function discover() {
  window.addEventListener("eip6963:announceProvider", ((event: CustomEvent) => {
    const { info, provider } = event.detail as { info: { rdns: string; icon: string }; provider: Eip1193 };
    if (announced || !METAMASK_RDNS.includes(info.rdns)) return;
    announced = { provider, icon: info.icon };
    // MetaMask announced after the first check (late injection): start over with it.
    if (started && state.status === "no-wallet") {
      started = false;
      state = { ...state, icon: info.icon };
      start();
      listeners.forEach((l) => l());
    } else state = { ...state, icon: info.icon };
  }) as EventListener);
  // Wallets answer synchronously during dispatch, so `announced` is set before start() reads it.
  window.dispatchEvent(new Event("eip6963:requestProvider"));
}

function start() {
  if (started || typeof window === "undefined") return;
  if (!discovered) {
    discovered = true;
    discover();
  }
  started = true;
  const eth = ethereum();
  if (!eth) {
    state = { ...state, status: "no-wallet", address: null };
    return;
  }
  eth.on?.("accountsChanged", ((accounts: string[]) => {
    if (!optedOut()) void adopt(accounts);
  }) as (...args: never[]) => void);
  eth.on?.("chainChanged", ((id: string) => {
    chainId = id;
    set({ status: statusFor(state.address) });
  }) as (...args: never[]) => void);

  if (optedOut()) {
    state = { ...state, status: "disconnected", address: null };
    return;
  }
  // Silent restore: eth_accounts never opens a prompt.
  eth.request({ method: "eth_accounts" }).then(adopt, () => set({ status: "disconnected" }));
}

export function getWallet(): WalletState {
  start();
  return state;
}

export function subscribeWallet(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useWallet() {
  return useSyncExternalStore(subscribeWallet, getWallet, () => SERVER);
}

export const walletActions = {
  /** Every "Connect wallet" button opens the picker; choosing MetaMask there calls connect(). */
  openPicker() {
    set({ pickerOpen: true });
  },
  closePicker() {
    set({ pickerOpen: false });
  },
  async connect() {
    set({ pickerOpen: false });
    const eth = ethereum();
    if (!eth) return set({ status: "no-wallet" });
    setOptOut(false);
    set({ status: "connecting" });
    try {
      await adopt(await eth.request({ method: "eth_requestAccounts" }));
    } catch {
      set({ status: "disconnected", address: null });
    }
  },
  cancelConnect() {
    set({ status: "disconnected", address: null });
  },
  disconnect() {
    setOptOut(true);
    set({ status: "disconnected", address: null });
    // MetaMask supports dropping the site permission; other wallets just stay opted out locally.
    ethereum()
      ?.request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] })
      .catch(() => {});
  },
  async switchNetwork() {
    const eth = ethereum();
    if (!eth) return;
    try {
      await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN.hexId }] });
    } catch (error) {
      if ((error as { code?: number }).code === 4001) return;
      await eth
        .request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: CHAIN.hexId,
              chainName: CHAIN.name,
              rpcUrls: [...CHAIN.rpcUrls],
              nativeCurrency: CHAIN.native,
              blockExplorerUrls: CHAIN.explorer ? [CHAIN.explorer] : undefined,
            },
          ],
        })
        .catch(() => {});
    }
  },
};
