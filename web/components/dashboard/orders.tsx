"use client";

import { useState } from "react";
import Link from "next/link";
import { Package, ScanLine } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { useDashboard } from "@/components/dashboard/seller-context";
import { useTx } from "@/components/dashboard/tx-dialog";
import { Amount, EmptyState, Skeleton, label, mono } from "@/components/dashboard/ui";
import { Countdown } from "@/components/fides/countdown";
import { ClaimableChip } from "@/components/fides/order-status";
import { actions } from "@/lib/chain/write";
import { qusdcText, shortAddress } from "@/lib/format";
import type { OrderStatus, OrderView } from "@/lib/types";
import { cn } from "@/lib/utils";

const tabs: { status: OrderStatus; label: string }[] = [
  { status: "open", label: "Open" },
  { status: "delivered", label: "Delivered" },
  { status: "claimed", label: "Claimed" },
  { status: "refunded", label: "Refunded" },
];

const empty: Record<OrderStatus, string> = {
  open: "No open orders. New orders show up here as soon as a buyer pays.",
  delivered: "Nothing delivered yet. Scan the buyer's code when you hand an order over.",
  claimed: "No claims. Keep it that way: deliver before the deadline.",
  refunded: "No refunds.",
};

const small = "inline-flex h-11 items-center md:h-9 gap-1.5 rounded-md border border-border bg-background px-3 text-sm hover:bg-muted";

function Deadline({ o }: { o: OrderView }) {
  if (o.status !== "open") return <span className="text-muted-foreground">—</span>;
  if (o.claimable) return <ClaimableChip />;
  return <Countdown to={o.deadline} />;
}

/** Seller orders by status: #, item, buyer, amount, deadline, Scan and Refund. Cards on phones. */
export function Orders() {
  const { orders, reload } = useDashboard();
  const tx = useTx();
  const [tab, setTab] = useState<OrderStatus>("open");

  const refund = (o: OrderView) =>
    tx.start({
      title: "Refund buyer",
      summary: [
        `Pays the buyer of #${o.id} ${qusdcText(o.amount6)} back from your bond`,
        "Counts as a refund on your record, not a claim",
        "The 1 % Fides fee isn't returned",
      ],
      run: () => actions.refund(o.id),
      onDone: reload,
    });

  const actionsFor = (o: OrderView) =>
    o.status === "open" ? (
      <span className="flex gap-2">
        <Link href={`/dashboard/scan?order=${o.id}`} className={small}>
          <ScanLine aria-hidden="true" className="size-4" />
          Scan
        </Link>
        <button type="button" onClick={() => refund(o)} className={small}>
          Refund
        </button>
      </span>
    ) : (
      <Link href={`/o/${o.id}`} className={small}>
        View
      </Link>
    );

  const shown = (orders ?? []).filter((o) => o.status === tab).sort((a, b) => (tab === "open" ? a.deadline - b.deadline : b.id - a.id));

  return (
    <div className="grid gap-6">
      <PageHeader title="Orders" description="Deliver each open order before its deadline, then scan the buyer's code." />

      <div role="tablist" aria-label="Order status" className="flex gap-1 overflow-x-auto">
        {tabs.map((t) => {
          const count = orders?.filter((o) => o.status === t.status).length ?? 0;
          return (
            <button
              key={t.status}
              type="button"
              role="tab"
              aria-selected={tab === t.status}
              onClick={() => setTab(t.status)}
              className={cn(
                "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md px-3 text-sm whitespace-nowrap transition-colors",
                tab === t.status ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              <span className={cn(mono, "text-xs opacity-70")}>{count}</span>
            </button>
          );
        })}
      </div>

      {!orders ? (
        <div className="grid gap-2" aria-busy="true" aria-label="Loading orders">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 rounded-lg" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <EmptyState icon={Package} title={empty[tab]} />
      ) : (
        <>
          {/* phones: cards */}
          <ul className="grid gap-3 md:hidden">
            {shown.map((o) => (
              <li key={o.id} className="grid gap-2 rounded-xl border border-border p-4">
                <div className="flex items-center justify-between gap-3">
                  <Link href={`/o/${o.id}`} className={cn(mono, "text-sm underline-offset-2 hover:underline")}>
                    #{o.id}
                  </Link>
                  <span className="text-sm">
                    <Deadline o={o} />
                  </span>
                </div>
                <p className="truncate">{o.title}</p>
                <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
                  <Amount value6={o.amount6} className="text-foreground" />
                  <span>
                    buyer <span className={mono}>{shortAddress(o.buyer)}</span>
                  </span>
                </p>
                <div className="pt-1">{actionsFor(o)}</div>
              </li>
            ))}
          </ul>

          {/* desktop: table */}
          <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className={cn(label, "[&>th]:bg-muted [&>th]:px-3.5 [&>th]:py-2.5 [&>th]:font-normal [&>th]:whitespace-nowrap")}>
                  <th className="text-left">#</th>
                  <th className="text-left">Item</th>
                  <th className="text-left">Buyer</th>
                  <th className="text-right">Amount</th>
                  <th className="text-left">{tab === "open" ? "Time left" : "Deadline"}</th>
                  <th className="text-left">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="[&_td]:border-t [&_td]:border-border [&_td]:px-3.5 [&_td]:py-2.5">
                {shown.map((o) => (
                  <tr key={o.id}>
                    <td className={mono}>
                      <Link href={`/o/${o.id}`} className="underline-offset-2 hover:underline">
                        #{o.id}
                      </Link>
                    </td>
                    <td className="max-w-[280px] truncate">{o.title}</td>
                    <td className={mono}>{shortAddress(o.buyer)}</td>
                    <td className="text-right whitespace-nowrap">
                      <Amount value6={o.amount6} />
                    </td>
                    <td className="whitespace-nowrap">
                      <Deadline o={o} />
                    </td>
                    <td className="text-right">{actionsFor(o)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {tx.dialog}
    </div>
  );
}
