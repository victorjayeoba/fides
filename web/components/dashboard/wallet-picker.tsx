"use client";

import { ArrowUpRight, ChevronRight, Wallet } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { QIE_WALLET_URL, useWallet, walletActions } from "@/lib/wallet";

const row =
  "flex min-h-[60px] w-full items-center gap-3 rounded-xl border border-border p-3.5 text-left transition-colors hover:bg-muted";

function WalletIcon({ icon }: { icon: string | null }) {
  return (
    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted">
      {icon ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URI from the wallet's own announcement
        <img src={icon} alt="" className="size-7" />
      ) : (
        <Wallet aria-hidden="true" strokeWidth={1.75} className="size-5" />
      )}
    </span>
  );
}

/** "Connect wallet" picker: every wallet the browser announced, QIE Wallet first. Mounted once in the root layout. */
export function WalletPicker() {
  const { pickerOpen, wallets } = useWallet();

  return (
    <Dialog open={pickerOpen} onOpenChange={(open) => !open && walletActions.closePicker()}>
      <DialogContent className="gap-0 sm:max-w-[400px]">
        <DialogTitle className="text-lg font-normal tracking-[-0.01em]">Connect a wallet</DialogTitle>
        <DialogDescription className="mt-1 text-sm text-muted-foreground">
          Fides runs on QIE Mainnet. You sign every payment yourself.
        </DialogDescription>

        <ul className="mt-5 grid gap-2">
          {wallets.map((w) => (
            <li key={w.id}>
              <button
                type="button"
                aria-label={w.name}
                onClick={() => void walletActions.connect(w.id)}
                className={row}
              >
                <WalletIcon icon={w.icon} />
                <span className="grid flex-1">
                  <span>{w.name}</span>
                  <span className="text-xs text-muted-foreground">Detected</span>
                </span>
                <ChevronRight aria-hidden="true" strokeWidth={1.75} className="size-4 text-muted-foreground" />
              </button>
            </li>
          ))}
          {!wallets.some((w) => w.name === "QIE Wallet" || w.id.includes("qie")) && (
            <li>
              <a href={QIE_WALLET_URL} target="_blank" rel="noreferrer" className={row}>
                <WalletIcon icon={null} />
                <span className="grid flex-1">
                  <span>QIE Wallet</span>
                  <span className="text-xs text-muted-foreground">Not installed</span>
                </span>
                <span className="inline-flex items-center gap-1 text-sm">
                  Install
                  <ArrowUpRight aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
                </span>
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
