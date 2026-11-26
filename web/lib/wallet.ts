"use client";

import { useSyncExternalStore } from "react";

import { CHAIN } from "@/lib/chain/config";
import type { Address } from "@/lib/types";

// Browser wallet store (BUILD-PLAN §7.4). Collects every EIP-6963 wallet; the picker lists QIE Wallet first
// (rdns "me.qiewallet"), then MetaMask, then the rest. Falls back to window.qie, then window.ethereum.
// QIE Wallet sets isMetaMask = true, so wallets are named from their EIP-6963 info, never from that flag.

export type WalletStatus = "no-wallet" | "disconnected" | "connecting" | "wrong-network" | "connected";

export interface Eip1193 {
  request(args: { method: string; params?: unknown[] | Record<string, unknown> }): Promise<unknown>;
  on?(event: string, fn: (...args: never[]) => void): void;
  removeListener?(event: string, fn: (...args: never[]) => void): void;
}

export interface WalletOption {
  /** rdns from EIP-6963, or "window.qie" / "window.ethereum" for the fallbacks. */
  id: string;
  name: string;
  /** Data URI from the wallet's own announcement. */
  icon: string | null;
  provider: Eip1193;
}

export interface WalletState {
  status: WalletStatus;
  address: Address | null;
  /** The wallet picker dialog is open. */
  pickerOpen: boolean;
  wallets: WalletOption[];
  /** The wallet in use (connected or being restored). */
  active: WalletOption | null;
}

export const QIE_WALLET_URL = "https://qiewallet.me";

const rank = (w: WalletOption) =>
  w.id === "me.qiewallet" || w.id.includes("qie") ? 0 : w.id.startsWith("io.metamask") ? 1 : 2;

const OPT_OUT = "fides.wallet.disconnected";
const CHOSEN = "fides.wallet.id";
// The server can't see the wallet: render "connecting" until the browser has checked.
const SERVER: WalletState = { status: "connecting", address: null, pickerOpen: false, wallets: [], active: null };

let state: WalletState = SERVER;
let chainId: string | null = null;
let started = false;
const listeners = new Set<() => void>();
const wired = new WeakSet<Eip1193>();

function set(next: Partial<WalletState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

const statusFor = (address: Address | null): WalletStatus =>
  !address ? "disconnected" : chainId?.toLowerCase() === CHAIN.hexId ? "connected" : "wrong-network";

function store(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // storage blocked: the choice lasts for this page view
  }
}

function read(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Frozen export used by lib/chain/write.ts: the EIP-1193 provider of the wallet the user connected. */
export const activeProvider = (): Eip1193 | undefined => state.active?.provider ?? state.wallets[0]?.provider;

async function adopt(wallet: WalletOption, accounts: unknown) {
  if (state.active?.id !== wallet.id) return;
  const first = Array.isArray(accounts) && typeof accounts[0] === "string" ? accounts[0] : null;
  if (first) chainId = (await wallet.provider.request({ method: "eth_chainId" })) as string;
  const address = first ? (first.toLowerCase() as Address) : null;
  set({ address, status: statusFor(address) });
}

/** Listens to one wallet's events; ignores them unless it is the active wallet. */
function wire(wallet: WalletOption) {
  if (wired.has(wallet.provider)) return;
  wired.add(wallet.provider);
  wallet.provider.on?.("accountsChanged", ((accounts: string[]) => {
    if (state.active?.provider === wallet.provider && read(OPT_OUT) !== "1") void adopt(wallet, accounts);
  }) as (...args: never[]) => void);
  wallet.provider.on?.("chainChanged", ((id: string) => {
    if (state.active?.provider !== wallet.provider) return;
    chainId = id;
    set({ status: statusFor(state.address) });
  }) as (...args: never[]) => void);
}

function addWallet(option: WalletOption) {
  if (state.wallets.some((w) => w.provider === option.provider || w.id === option.id)) return;
  const wallets = [...state.wallets, option].sort((a, b) => rank(a) - rank(b));
  set({ wallets });
}

/** Silent restore with the remembered wallet (or the first one): eth_accounts never opens a prompt. */
function restore() {
  const chosen = read(CHOSEN);
  const wallet = state.wallets.find((w) => w.id === chosen) ?? state.wallets[0];
  if (!wallet) return set({ status: "no-wallet", address: null, active: null });
  if (state.active && state.status !== "no-wallet") return;
  set({ active: wallet });
  wire(wallet);
  if (read(OPT_OUT) === "1") return set({ status: "disconnected", address: null });
  set({ status: "connecting" });
  wallet.provider.request({ method: "eth_accounts" }).then(
    (accounts) => adopt(wallet, accounts),
    () => set({ status: "disconnected" }),
  );
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  state = { ...state, status: "connecting" };

  window.addEventListener("eip6963:announceProvider", ((event: CustomEvent) => {
    const { info, provider } = event.detail as {
      info: { rdns?: string; name?: string; icon?: string; uuid?: string };
      provider: Eip1193;
    };
    if (!provider?.request) return;
    const before = state.wallets.length;
    addWallet({
      id: info.rdns || info.uuid || info.name || "wallet",
      name: info.name || "Browser wallet",
      icon: info.icon || null,
      provider,
    });
    // A wallet announced after the first check (late injection): restore with it.
    if (before === 0 && state.wallets.length > 0 && state.status === "no-wallet") restore();
  }) as EventListener);
  // Wallets answer synchronously during dispatch, so announcements land before the fallbacks below.
  window.dispatchEvent(new Event("eip6963:requestProvider"));

  const w = window as unknown as { qie?: Eip1193; ethereum?: Eip1193 };
  if (w.qie?.request) addWallet({ id: "window.qie", name: "QIE Wallet", icon: null, provider: w.qie });
  if (w.ethereum?.request) addWallet({ id: "window.ethereum", name: "Browser wallet", icon: null, provider: w.ethereum });

  restore();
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
  /** Every "Connect wallet" button opens the picker; choosing a wallet there calls connect(id). */
  openPicker() {
    set({ pickerOpen: true });
  },
  closePicker() {
    set({ pickerOpen: false });
  },
  async connect(id?: string) {
    const wallet = state.wallets.find((w) => w.id === id) ?? state.active ?? state.wallets[0];
    set({ pickerOpen: false });
    if (!wallet) return set({ status: "no-wallet" });
    store(OPT_OUT, null);
    store(CHOSEN, wallet.id);
    wire(wallet);
    set({ active: wallet, status: "connecting", address: null });
    try {
      await adopt(wallet, await wallet.provider.request({ method: "eth_requestAccounts" }));
    } catch {
      if (state.active?.id === wallet.id) set({ status: "disconnected", address: null });
    }
  },
  cancelConnect() {
    set({ status: "disconnected", address: null });
  },
  disconnect() {
    store(OPT_OUT, "1");
    set({ status: "disconnected", address: null });
    // Some wallets support dropping the site permission; the rest just stay opted out locally.
    activeProvider()
      ?.request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] })
      .catch(() => {});
  },
  async switchNetwork() {
    const eth = activeProvider();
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
    // Some wallets switch without emitting chainChanged: re-read.
    const wallet = state.active;
    if (wallet) {
      chainId = (await wallet.provider.request({ method: "eth_chainId" }).catch(() => chainId)) as string | null;
      set({ status: statusFor(state.address) });
    }
  },
};
