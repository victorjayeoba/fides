"use client";

import { motion, type MotionProps } from "motion/react";

import { statusLabel } from "@/components/fides/order-status";
import type { OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

// Buy-flow motion bits. The root MotionConfig (reducedMotion="user") turns the transforms off with reduced motion.

/** A ✓ that draws itself in 250 ms. Size and colour come from className, like a lucide icon. */
export function Tick({ className, delay = 0 }: { className?: string; delay?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <motion.path
        d="M20 6 9 17l-5-5"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.25, ease: "easeOut", delay }}
      />
    </svg>
  );
}

/** Spread on a motion element: three quick horizontal shakes (300 ms) when it mounts, for errors. */
export const shake: Pick<MotionProps, "initial" | "animate" | "transition"> = {
  initial: { x: 0 },
  animate: { x: [0, -5, 5, -5, 5, -3, 3, 0] },
  transition: { duration: 0.3 },
};

const tone: Record<Exclude<OrderStatus, "open">, string> = {
  delivered: "text-green",
  claimed: "text-destructive",
  refunded: "text-offered",
};

/** "DELIVERED" / "CLAIMED" / "REFUNDED" rubber stamp: lands with a spring, then one ring pulse. Decorative. */
export function DeliveredStamp({ status, className }: { status: OrderStatus; className?: string }) {
  if (status === "open") return null;
  return (
    <motion.span
      aria-hidden="true"
      initial={{ scale: 1.3, rotate: -4, opacity: 0 }}
      animate={{ scale: 1, rotate: -4, opacity: 1 }}
      transition={{ type: "spring", duration: 0.3, bounce: 0.35 }}
      className={cn(
        "pointer-events-none relative inline-block rounded-md border-2 border-current bg-background px-2.5 py-1 font-mono text-xs font-medium tracking-[.15em] uppercase",
        tone[status],
        className,
      )}
    >
      {statusLabel(status)}
      <motion.span
        className="absolute -inset-0.5 rounded-md border-2 border-current"
        initial={{ scale: 1, opacity: 0 }}
        animate={{ scale: [1, 1.35], opacity: [0.5, 0] }}
        transition={{ delay: 0.3, duration: 0.6, ease: "easeOut" }}
      />
    </motion.span>
  );
}
