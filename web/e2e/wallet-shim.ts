// Scripted test wallet for Playwright. The page gets an EIP-1193 provider (announced via EIP-6963 as
// "Fides Test Wallet" and set as window.ethereum); every request is proxied to Node, where an ethers Wallet signs.
// Test keys only: Hardhat's public keys locally, or the SELLER / BUYER env keys for a mainnet smoke test.
import type { BrowserContext } from "playwright";
import { JsonRpcProvider, Wallet, getBytes, isHexString } from "ethers";

export interface TestWallet {
  address: string;
  wallet: Wallet;
  provider: JsonRpcProvider;
  request(method: string, params?: unknown[]): Promise<unknown>;
}

export function createTestWallet(privateKey: string, rpcUrl: string, chainId: number): TestWallet {
  const provider = new JsonRpcProvider(rpcUrl, chainId, { staticNetwork: true, cacheTimeout: -1 }); // no cache: fresh nonces
  const wallet = new Wallet(privateKey, provider);
  let connected = false;
  const accounts = () => (connected ? [wallet.address.toLowerCase()] : []);

  async function request(method: string, params: unknown[] = []): Promise<unknown> {
    switch (method) {
      case "eth_chainId":
        return "0x" + chainId.toString(16);
      case "net_version":
        return String(chainId);
      case "eth_accounts":
        return accounts();
      case "eth_requestAccounts":
        connected = true;
        return accounts();
      case "wallet_requestPermissions":
        connected = true;
        return [{ parentCapability: "eth_accounts" }];
      case "wallet_revokePermissions":
        connected = false;
        return null;
      case "wallet_switchEthereumChain":
      case "wallet_addEthereumChain":
        return null; // always on the test chain
      case "personal_sign": {
        const [message] = params as [string, string];
        return wallet.signMessage(isHexString(message) ? getBytes(message) : message);
      }
      case "eth_sendTransaction": {
        const tx = params[0] as { to: string; data?: string; value?: string; gas?: string };
        const sent = await wallet.sendTransaction({
          to: tx.to,
          data: tx.data,
          value: tx.value ? BigInt(tx.value) : 0n,
          gasLimit: tx.gas ? BigInt(tx.gas) : undefined,
        });
        return sent.hash;
      }
      default:
        return provider.send(method, params);
    }
  }

  return { address: wallet.address, wallet, provider, request };
}

const PROVIDER_SHIM = `(() => {
  const listeners = {};
  const provider = {
    request: async ({ method, params }) => {
      const r = await window.__fidesWallet(method, params ?? []);
      if (r.error) throw Object.assign(new Error(r.error.message), r.error);
      return r.result;
    },
    on: (ev, fn) => { (listeners[ev] ??= []).push(fn); return provider; },
    removeListener: (ev, fn) => { listeners[ev] = (listeners[ev] ?? []).filter((f) => f !== fn); return provider; },
  };
  Object.defineProperty(window, "ethereum", { value: provider, configurable: true, writable: true });
  const info = { uuid: "6f1d5e0a-fides-test-wallet", name: "Fides Test Wallet", icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'/%3E", rdns: "dev.fides.testwallet" };
  const announce = () => window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info, provider }) }));
  window.addEventListener("eip6963:requestProvider", announce);
  announce();
})();`;

/** Gives every page in `context` the test wallet. Call before opening pages. */
export async function installWallet(context: BrowserContext, w: TestWallet) {
  await context.exposeFunction("__fidesWallet", async (method: string, params: unknown[]) => {
    try {
      return { result: await w.request(method, params) };
    } catch (err) {
      // Keep the JSON-RPC code and revert data so the app can turn reverts into sentences.
      const e = err as {
        code?: unknown;
        message?: string;
        shortMessage?: string;
        data?: unknown;
        error?: { code?: number; message?: string; data?: unknown };
      };
      return {
        error: {
          code: e.error?.code ?? (typeof e.code === "number" ? e.code : -32603),
          message: e.error?.message ?? e.shortMessage ?? e.message ?? "wallet error",
          data: e.error?.data ?? e.data,
        },
      };
    }
  });
  await context.addInitScript(PROVIDER_SHIM);
}
