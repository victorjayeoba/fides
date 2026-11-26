import { ShieldCheck } from "lucide-react";

import { Amount, ExplorerLink, label, mono } from "@/components/dashboard/ui";
import { ADDRESSES, explorerAddress } from "@/lib/chain/config";
import { monthYear } from "@/lib/format";
import type { SellerView } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The seller's bond and record: the most important element on a seller page (BUILD-PLAN §7.3). */
export function TrustCard({
  seller,
  compact,
  className,
}: {
  seller: Pick<SellerView, "bond6" | "free6" | "since" | "delivered" | "claimed">;
  compact?: boolean;
  className?: string;
}) {
  const bonded = BigInt(seller.bond6) > 0n;

  return (
    <section
      aria-label="Seller's bond and record"
      className={cn("rounded-2xl border border-border bg-background", compact ? "p-4" : "p-5 sm:p-6", className)}
    >
      <p className={cn(label, "inline-flex items-center gap-1.5")}>
        <ShieldCheck aria-hidden="true" strokeWidth={1.75} className="size-3.5 text-green" />
        Bond on QIE
      </p>

      <p className={cn("mt-2 leading-none tracking-[-0.02em]", compact ? "text-[26px]" : "text-[clamp(32px,8vw,44px)]")}>
        <Amount value6={seller.bond6} testId="seller-bond" />{" "}
        <span className="text-[0.45em] tracking-normal text-muted-foreground">bonded</span>
      </p>

      <p className="mt-3 text-sm">
        <span className={mono} data-testid="seller-delivered">
          {seller.delivered}
        </span>{" "}
        delivered · <span className={mono} data-testid="seller-claims">
          {seller.claimed}
        </span>{" "}
        {seller.claimed === 1 ? "claim" : "claims"}
        {seller.since ? <> · selling since {monthYear(seller.since)}</> : null}
      </p>

      {bonded ? (
        <p className="mt-1 text-sm text-muted-foreground">
          Covers <Amount value6={seller.free6} className="text-foreground" /> of new orders right now
        </p>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">
          This seller hasn&apos;t bonded yet. Orders open once they lock QUSDC behind their name.
        </p>
      )}

      {!compact && (
        <p className="mt-4 border-t border-border pt-4 text-sm text-muted-foreground">
          If an order isn&apos;t delivered on time, the buyer is paid back from this bond automatically.{" "}
          <ExplorerLink href={explorerAddress(ADDRESSES.fides)} className="text-foreground">
            Read it on the QIE explorer
          </ExplorerLink>
        </p>
      )}
    </section>
  );
}
