"use client";

import { useState } from "react";

import { PageHeader } from "@/components/dashboard/page-header";
import { useDashboard } from "@/components/dashboard/seller-context";
import { ErrorNote, Skeleton } from "@/components/dashboard/ui";
import { RiderPanel } from "@/components/fides/order-page";
import { Scanner, type ScanResult } from "@/components/fides/scanner";
import { Button } from "@/components/ui/button";
import { useOrder } from "@/lib/use-api";

/** Seller's scan screen: read the buyer's QR (or type it), check it against the order, confirm delivery. */
export function Scan({ orderId }: { orderId?: number }) {
  const { reload: reloadShop, address } = useDashboard();
  const [scan, setScan] = useState<ScanResult | null>(null);
  const { order, error, reload } = useOrder(scan?.orderId ?? null);

  return (
    <div className="grid max-w-[640px] gap-6">
      <PageHeader
        title="Scan"
        description="Scan the buyer's delivery QR once they've checked the item. No scan, no handover."
      />

      {!scan ? (
        <Scanner onResult={setScan} orderId={orderId} />
      ) : (
        <div className="grid gap-4">
          {error ? (
            <ErrorNote onRetry={reload}>
              {error.status === 404 ? `No order #${scan.orderId}. Check the number and try again.` : error.message}
            </ErrorNote>
          ) : !order ? (
            <Skeleton className="h-56 rounded-2xl" />
          ) : (
            <>
              {order.seller.toLowerCase() !== address.toLowerCase() && (
                <p role="status" className="rounded-lg bg-yellow/30 px-4 py-2.5 text-sm">
                  Order #{order.id} belongs to another seller. You can still confirm it if you&apos;re delivering it.
                </p>
              )}
              <RiderPanel
                order={order}
                code={scan.code}
                refresh={() => {
                  reload();
                  reloadShop();
                }}
              />
            </>
          )}
          <Button type="button" variant="outline" className="h-11 justify-self-start" onClick={() => setScan(null)}>
            Scan another code
          </Button>
        </div>
      )}
    </div>
  );
}
