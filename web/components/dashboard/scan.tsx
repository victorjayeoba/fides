"use client";

import { useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { useDashboard } from "@/components/dashboard/seller-context";
import { ErrorNote, Skeleton } from "@/components/dashboard/ui";
import { RiderPanel } from "@/components/fides/order-page";
import { Scanner, type ScanResult } from "@/components/fides/scanner";
import { Button } from "@/components/ui/button";
import { useOrder } from "@/lib/use-api";

/** A scan that must not lead to a handover. */
function Blocked({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-3 rounded-2xl border-2 border-destructive bg-destructive/10 px-4 py-4 text-lg leading-snug text-destructive"
    >
      <X aria-hidden="true" strokeWidth={2.5} className="mt-0.5 size-6 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/**
 * Seller's scan screen: read the buyer's QR (or type it), check it against the order, confirm delivery.
 * Blocks a code for a different order than the one opened (?order=X) and a code for another seller's order.
 */
export function Scan({ orderId }: { orderId?: number }) {
  const { reload: reloadShop, address } = useDashboard();
  const [scan, setScan] = useState<ScanResult | null>(null);
  const wrongOrder = !!scan && !!orderId && scan.orderId !== orderId;
  const { order, error, reload } = useOrder(scan && !wrongOrder ? scan.orderId : null);

  return (
    <div className="grid max-w-[640px] gap-6">
      <PageHeader
        title="Scan"
        description={
          orderId
            ? `Scan the buyer's delivery QR for order #${orderId} once they've checked the item.`
            : "Scan the buyer's delivery QR once they've checked the item. No scan, no handover."
        }
      />

      {!scan ? (
        <Scanner onResult={setScan} orderId={orderId} />
      ) : (
        <div className="grid gap-4">
          {wrongOrder ? (
            <Blocked>
              This code is for order #{scan.orderId}, not #{orderId}.
            </Blocked>
          ) : error ? (
            <ErrorNote onRetry={reload}>
              {error.status === 404 ? `No order #${scan.orderId}. Check the number and try again.` : error.message}
            </ErrorNote>
          ) : !order ? (
            <Skeleton className="h-56 rounded-2xl" />
          ) : order.seller.toLowerCase() !== address.toLowerCase() ? (
            <Blocked>This code is for an order with another seller. Don&apos;t hand anything over.</Blocked>
          ) : (
            <RiderPanel
              order={order}
              code={scan.code}
              refresh={() => {
                reload();
                reloadShop();
              }}
            />
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" className="h-11" onClick={() => setScan(null)}>
              Scan another code
            </Button>
            {wrongOrder && (
              <Link
                href="/dashboard/scan"
                className="inline-flex min-h-11 items-center text-sm underline underline-offset-2"
              >
                Scan without an order number
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
