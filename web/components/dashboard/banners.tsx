"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, ListChecks } from "lucide-react";

import { setupState, useDashboard } from "@/components/dashboard/seller-context";
import { buttonVariants } from "@/components/ui/button";
import { CHAIN } from "@/lib/chain/config";
import { cn } from "@/lib/utils";
import { walletActions } from "@/lib/wallet";

export function Banner({ tone, children }: { tone: "danger" | "attention"; children: React.ReactNode }) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("border-b border-border", tone === "danger" ? "bg-destructive/10" : "bg-yellow/30")}
    >
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm sm:px-6">
        {children}
      </div>
    </div>
  );
}

export function WrongNetworkBanner() {
  return (
    <Banner tone="danger">
      <AlertTriangle aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0 text-destructive" />
      <p className="min-w-0 flex-1 text-destructive">
        Your wallet is on another network. Fides runs on {CHAIN.name}, so actions are paused.
      </p>
      <button
        type="button"
        onClick={() => void walletActions.switchNetwork()}
        className={cn(buttonVariants({ size: "sm" }), "h-9")}
      >
        Switch network
      </button>
    </Banner>
  );
}

/** The API couldn't be reached. Pages keep their skeletons (or the last good data) behind it. */
export function LiveErrorBanner() {
  const { error, reload } = useDashboard();
  if (!error) return null;
  return (
    <Banner tone="danger">
      <AlertTriangle aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0 text-destructive" />
      <p className="min-w-0 flex-1 text-destructive">Couldn&apos;t load your shop: {error.message}</p>
      <button type="button" onClick={reload} className={cn(buttonVariants({ size: "sm" }), "h-9")}>
        Retry
      </button>
    </Banner>
  );
}

export function SetupBanner() {
  const { seller, listings, balances } = useDashboard();
  if (!seller || !listings) return null;
  const s = setupState(seller, listings, balances);
  if (s.bonded && s.listed) return null;
  return (
    <Banner tone="attention">
      <ListChecks aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0" />
      <p className="min-w-0 flex-1">
        {s.bonded ? "Add your first listing to start selling" : "Lock a bond so buyers can order"} ·{" "}
        <span className="font-mono tabular-nums">
          {s.done} of {s.total}
        </span>{" "}
        done
      </p>
      <Link
        href="/dashboard/setup"
        className="inline-flex min-h-9 items-center gap-1 underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
      >
        Continue setup
        <ArrowRight aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
      </Link>
    </Banner>
  );
}
