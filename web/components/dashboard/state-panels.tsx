"use client";

import Link from "next/link";
import { ArrowUpRight, Loader2, Wallet } from "lucide-react";

import { LogoMark } from "@/components/site/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { QIE_WALLET_URL, walletActions } from "@/lib/wallet";

/** Blurred outline of the Overview, so the empty state still shows what's behind the door. */
function BlurredOverview() {
  const block = "rounded-xl border border-border bg-muted";
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden opacity-70 blur-[6px]">
      <div className="mx-auto grid max-w-[1320px] gap-4 px-6 pt-8">
        <div className="h-9 w-48 rounded-md border border-border bg-muted" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={cn(block, "h-24")} />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-[5fr_7fr]">
          <div className={cn(block, "h-48")} />
          <div className={cn(block, "h-48")} />
        </div>
        <div className={cn(block, "h-72")} />
      </div>
    </div>
  );
}

function PanelCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative z-10 w-full max-w-[420px] rounded-2xl border border-border bg-background p-8 text-center shadow-[0_1px_2px_rgba(12,10,8,.04),0_24px_60px_-24px_rgba(12,10,8,.18)]">
      {children}
    </div>
  );
}

/** The one "Connect wallet" button for a page. `blur` draws the dashboard outline behind it. */
export function ConnectPanel({
  connecting,
  title = "Connect your wallet",
  body = "Lock a bond, list what you sell and see every order in one place.",
  blur = true,
}: {
  connecting: boolean;
  title?: string;
  body?: string;
  blur?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative grid place-items-center px-4 py-16",
        blur && "min-h-[calc(100vh-56px)]",
      )}
    >
      {blur && <BlurredOverview />}
      <PanelCard>
        <LogoMark className="mx-auto size-10 rounded-[9px]" />
        <h1 className="mt-5 text-[26px] leading-tight tracking-[-0.02em]">{title}</h1>
        <p className="mt-2 text-muted-foreground">{body}</p>
        <div className="mt-7 grid gap-2">
          {connecting ? (
            <>
              <span
                className={cn(buttonVariants({ size: "lg" }), "pointer-events-none w-full opacity-80")}
                aria-live="polite"
              >
                <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
                Waiting for wallet…
              </span>
              <button
                type="button"
                onClick={() => walletActions.cancelConnect()}
                className="h-11 text-sm text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => walletActions.openPicker()}
              className={cn(buttonVariants({ size: "lg" }), "w-full")}
            >
              <Wallet aria-hidden="true" strokeWidth={1.75} />
              Connect wallet
            </button>
          )}
        </div>
        <p className="mt-5 text-xs text-muted-foreground">QIE Wallet, MetaMask or any browser wallet · QIE Mainnet</p>
      </PanelCard>
    </div>
  );
}

export function NoWalletPanel({ blur = true }: { blur?: boolean }) {
  return (
    <div className={cn("relative grid place-items-center px-4 py-16", blur && "min-h-[calc(100vh-56px)]")}>
      {blur && <BlurredOverview />}
      <PanelCard>
        <span className="mx-auto grid size-12 place-items-center rounded-xl bg-muted">
          <Wallet aria-hidden="true" strokeWidth={1.75} className="size-6" />
        </span>
        <h1 className="mt-5 text-[26px] leading-tight tracking-[-0.02em]">Fides needs a wallet</h1>
        <p className="mt-2 text-muted-foreground">
          You sign every bond and payment yourself, so you need a wallet like QIE Wallet. On a phone, open this page in
          the wallet&apos;s own browser.
        </p>
        <div className="mt-7 grid gap-3">
          <a
            href={QIE_WALLET_URL}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ size: "lg" }), "w-full")}
          >
            Get QIE Wallet
            <ArrowUpRight aria-hidden="true" strokeWidth={1.75} />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          <Link href="/" className="py-2 text-sm text-muted-foreground hover:text-foreground">
            Back to Fides
          </Link>
        </div>
      </PanelCard>
    </div>
  );
}
