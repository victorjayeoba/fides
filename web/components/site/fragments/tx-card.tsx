import { ArrowUpRight } from "lucide-react";

import { CHAIN, explorerTx } from "@/lib/chain/config";
import { ago, qusdc, sellerLabel, shortHash } from "@/lib/format";
import type { ActivityItem, ActivityKind } from "@/lib/types";
import { cn } from "@/lib/utils";

import { fragmentCard, mono } from "./styles";

const kinds: Record<ActivityKind, { label: string; pill: string; dot: string }> = {
  bonded: { label: "Bonded", pill: "bg-green-soft text-green", dot: "bg-green" },
  withdrawn: { label: "Withdrawn", pill: "bg-muted text-muted-foreground", dot: "bg-muted-foreground" },
  listed: { label: "Listed", pill: "bg-muted text-muted-foreground", dot: "bg-muted-foreground" },
  placed: { label: "Order paid", pill: "bg-open-soft text-open", dot: "bg-open" },
  delivered: { label: "Delivered", pill: "bg-green-soft text-green", dot: "bg-green" },
  claimed: { label: "Claimed", pill: "bg-destructive/10 text-destructive", dot: "bg-destructive" },
  refunded: { label: "Refunded", pill: "bg-offered-soft text-offered", dot: "bg-offered" },
};

/** One real Fides event as a receipt: kind, amount, seller, time, hash and an explorer link. */
export function TxCard({ item, now, className }: { item: ActivityItem; now: number; className?: string }) {
  const k = kinds[item.kind];
  return (
    <div className={cn(fragmentCard, "w-[300px] shrink-0 p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs", k.pill)}>
          <span aria-hidden="true" className={cn("size-1.5 rounded-full", k.dot)} />
          {k.label}
        </span>
        {item.orderId ? (
          <span className={cn(mono, "text-[11px] text-muted-foreground")}>Order #{item.orderId}</span>
        ) : null}
      </div>

      <p className={cn(mono, "mt-4 text-[20px] leading-none")}>
        {item.amount6 ? (
          <>
            {qusdc(item.amount6)} <span className="text-xs text-muted-foreground">QUSDC</span>
          </>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </p>
      <p className="mt-2 truncate text-sm text-muted-foreground">
        {sellerLabel(item.sellerName, item.seller)} · {ago(item.at, now)}
      </p>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
        <span className={mono}>{shortHash(item.tx)}</span>
        {CHAIN.explorer && (
          <a
            href={explorerTx(item.tx)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-sm transition-colors hover:text-foreground"
          >
            QIE explorer <ArrowUpRight aria-hidden="true" strokeWidth={1.75} className="size-3" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        )}
      </div>
    </div>
  );
}
