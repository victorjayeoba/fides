import { AlertTriangle } from "lucide-react";

import type { OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const style: Record<OrderStatus, { label: string; className: string }> = {
  open: { label: "Open", className: "bg-open-soft text-open" },
  delivered: { label: "Delivered", className: "bg-green-soft text-green" },
  claimed: { label: "Claimed", className: "bg-destructive/10 text-destructive" },
  refunded: { label: "Refunded", className: "bg-offered-soft text-offered" },
};

export const statusLabel = (status: OrderStatus) => style[status].label;

/** Order status pill: colour plus text (never colour alone). */
export function StatusBadge({
  status,
  className,
  testId,
}: {
  status: OrderStatus;
  className?: string;
  testId?: string;
}) {
  const s = style[status];
  return (
    <span
      data-testid={testId}
      className={cn(
        "inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-full px-[9px] text-xs whitespace-nowrap before:size-1.5 before:rounded-full before:bg-current",
        s.className,
        className,
      )}
    >
      {s.label}
    </span>
  );
}

/** Open and past the deadline: the buyer can claim. */
export function ClaimableChip({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center gap-1 rounded-full bg-yellow/40 px-2 text-xs whitespace-nowrap",
        className,
      )}
    >
      <AlertTriangle aria-hidden="true" strokeWidth={1.75} className="size-3" />
      Claimable
    </span>
  );
}
