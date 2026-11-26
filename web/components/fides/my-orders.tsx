"use client";

import Link from "next/link";
import { ChevronRight, Package } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { ConnectPanel, NoWalletPanel } from "@/components/dashboard/state-panels";
import { Amount, EmptyState, ErrorNote, Skeleton, mono } from "@/components/dashboard/ui";
import { Countdown } from "@/components/fides/countdown";
import { ClaimableChip, StatusBadge } from "@/components/fides/order-status";
import { buttonVariants } from "@/components/ui/button";
import { sellerLabel } from "@/lib/format";
import { useBuyerOrders } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { useWallet } from "@/lib/wallet";

/** The connected wallet's orders as a buyer: status, countdown, and a Claim chip when claimable. */
export function MyOrders() {
  const wallet = useWallet();
  const { orders, error, reload } = useBuyerOrders(wallet.address);

  if (wallet.status === "no-wallet") return <NoWalletPanel blur={false} />;
  if (!wallet.address)
    return (
      <ConnectPanel
        connecting={wallet.status === "connecting"}
        title="See your orders"
        body="Connect the wallet you paid with to see your orders and delivery codes."
        blur={false}
      />
    );

  return (
    <div className="mx-auto grid max-w-[720px] gap-6">
      <PageHeader title="My orders" description="Everything you bought on Fides with this wallet." />

      {error && <ErrorNote onRetry={reload}>{error.message}</ErrorNote>}

      {!orders && !error ? (
        <div className="grid gap-3" aria-busy="true" aria-label="Loading your orders">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[104px] rounded-xl" />
          ))}
        </div>
      ) : orders && orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No orders yet"
          body="When you buy from a seller on Fides, your orders and delivery codes show up here."
          action={
            <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
              How Fides works
            </Link>
          }
        />
      ) : (
        <ul className="grid gap-3">
          {orders?.map((o) => (
            <li key={o.id}>
              <Link
                href={`/o/${o.id}`}
                className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border p-4 transition-colors hover:border-foreground/40"
              >
                <div className="grid min-w-0 gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn(mono, "text-sm text-muted-foreground")}>#{o.id}</span>
                    <StatusBadge status={o.status} />
                    {o.claimable && <ClaimableChip />}
                  </div>
                  <p className="truncate">{o.title}</p>
                  <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                    <Amount value6={o.amount6} className="text-foreground" />
                    <span>from {sellerLabel(o.sellerName, o.seller)}</span>
                    {o.status === "open" && !o.claimable && (
                      <span>
                        · <Countdown to={o.deadline} /> left
                      </span>
                    )}
                  </p>
                </div>
                <ChevronRight
                  aria-hidden="true"
                  strokeWidth={1.75}
                  className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
