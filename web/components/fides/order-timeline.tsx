"use client";

import { ArrowUpRight, Check } from "lucide-react";

import { mono } from "@/components/dashboard/ui";
import { Countdown, Deadline } from "@/components/fides/countdown";
import { statusLabel } from "@/components/fides/order-status";
import { CHAIN, explorerTx } from "@/lib/chain/config";
import { shortHash } from "@/lib/format";
import type { OrderView } from "@/lib/types";
import { cn } from "@/lib/utils";

function TxLink({ hash }: { hash?: string }) {
  if (!hash || !CHAIN.explorer) return hash ? <span className={cn(mono, "text-xs")}>{shortHash(hash)}</span> : null;
  return (
    <a
      href={explorerTx(hash)}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground"
    >
      {shortHash(hash)} · explorer
      <ArrowUpRight aria-hidden="true" strokeWidth={1.75} className="size-3" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** Placed → Delivered / Claimed / Refunded, with explorer links (BUILD-PLAN §7.3). */
export function OrderTimeline({ order }: { order: OrderView }) {
  const open = order.status === "open";
  const steps = [
    {
      title: "Placed and paid",
      done: true,
      detail: <Deadline at={order.placedAt} />,
      tx: order.txs.placed,
    },
    open
      ? {
          title: order.claimable ? "Not delivered in time" : "Waiting for delivery",
          done: false,
          detail: order.claimable ? (
            "The buyer can claim the full amount from the seller's bond now."
          ) : (
            <>
              Deliver by <Deadline at={order.deadline} /> · <Countdown to={order.deadline} /> left
            </>
          ),
          tx: undefined,
        }
      : {
          title: statusLabel(order.status),
          done: true,
          detail:
            order.status === "delivered"
              ? "The buyer's code was confirmed. The bond is unlocked."
              : order.status === "claimed"
                ? "The buyer was paid back from the seller's bond."
                : "The seller refunded the buyer from their bond.",
          tx: order.txs.closed,
        },
  ];

  return (
    <ol className="grid gap-0">
      {steps.map((step, i) => (
        <li key={step.title} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3">
          <div className="flex flex-col items-center">
            <span
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full border",
                step.done ? "border-foreground bg-foreground text-background" : "border-foreground bg-yellow",
              )}
            >
              {step.done ? (
                <Check aria-hidden="true" strokeWidth={2.5} className="size-3.5" />
              ) : (
                <span aria-hidden="true" className="size-1.5 rounded-full bg-foreground" />
              )}
            </span>
            {i < steps.length - 1 && <span className="my-1 w-px flex-1 bg-border" />}
          </div>
          <div className={cn("min-w-0", i < steps.length - 1 && "pb-5")}>
            <p className="pt-0.5">{step.title}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{step.detail}</p>
            {step.tx && (
              <p className="mt-1">
                <TxLink hash={step.tx} />
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
