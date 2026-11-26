"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { useDashboard } from "@/components/dashboard/seller-context";
import { useTx } from "@/components/dashboard/tx-dialog";
import { PageSkeleton, field, label, mono, panel } from "@/components/dashboard/ui";
import { Button } from "@/components/ui/button";
import { actions, ensureAllowance } from "@/lib/chain/write";
import { parseQusdc, qusdc, qusdcText } from "@/lib/format";
import { cn } from "@/lib/utils";

function AmountForm({
  id,
  title,
  button,
  hint,
  onSubmit,
  max,
}: {
  id: string;
  title: string;
  button: string;
  hint: React.ReactNode;
  onSubmit: (amount6: bigint) => string | null;
  max?: string;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const amount = parseQusdc(value);
        const problem = amount ? onSubmit(amount) : "Enter an amount in QUSDC, like 50 or 12.50.";
        setError(problem);
        if (!problem) setValue("");
      }}
      className={cn(panel, "grid content-start gap-3 p-4 sm:p-5")}
    >
      <label htmlFor={id} className="text-sm">
        {title}
      </label>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            id={id}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            inputMode="decimal"
            aria-invalid={!!error || undefined}
            aria-describedby={`${id}-hint`}
            className={cn(field, mono, "pr-16")}
            placeholder="0.00"
          />
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
            QUSDC
          </span>
        </div>
        <Button type="submit" className="h-11 shrink-0">
          {button}
        </Button>
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {hint}
        {max && (
          <>
            {" "}
            <button type="button" onClick={() => setValue(max)} className="min-h-6 underline underline-offset-2 hover:text-foreground">
              Use all
            </button>
          </>
        )}
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

/** The seller's bond: balance, deposit (approve then deposit), withdraw the free part, and the rule in plain words. */
export function Bond() {
  const { seller, balances, reload, reloadBalances } = useDashboard();
  const tx = useTx();
  if (!seller) return <PageSkeleton />;

  const free = BigInt(seller.free6);
  const after = () => {
    reload();
    reloadBalances();
  };

  return (
    <div className="grid max-w-[880px] gap-6">
      <PageHeader title="Bond" description="QUSDC you lock behind your name. It pays buyers back if you don't deliver." />

      <section aria-label="Bond balance" className={cn(panel, "grid gap-4 p-5 sm:p-6")}>
        <p className={label}>Bonded</p>
        <p className={cn(mono, "text-[clamp(36px,8vw,52px)] leading-none tracking-[-0.03em]")}>
          <span data-testid="bond-total">{qusdc(seller.bond6)}</span>{" "}
          <span className="text-[0.4em] tracking-normal text-muted-foreground">QUSDC</span>
        </p>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border text-sm">
          <div className="bg-background px-3 py-2.5">
            <dt className="text-xs text-muted-foreground">Free to cover new orders</dt>
            <dd className={cn(mono, "mt-0.5 text-base")}>
              <span data-testid="bond-free">{qusdc(seller.free6)}</span>
            </dd>
          </div>
          <div className="bg-background px-3 py-2.5">
            <dt className="text-xs text-muted-foreground">Locked in {seller.open} open {seller.open === 1 ? "order" : "orders"}</dt>
            <dd className={cn(mono, "mt-0.5 text-base")}>{qusdc(seller.locked6)}</dd>
          </div>
        </dl>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <AmountForm
          id="deposit"
          title="Deposit amount"
          button="Deposit"
          hint={
            balances ? (
              <>
                In your wallet: <span className={mono}>{qusdcText(balances.qusdc6)}</span>.{" "}
                <a href="https://dex.qie.digital" target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 underline underline-offset-2">
                  Get QUSDC on QIEDEX
                  <ArrowUpRight aria-hidden="true" className="size-3" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </>
            ) : (
              "Approve, then deposit: two signatures the first time."
            )
          }
          onSubmit={(amount) => {
            if (balances && amount > BigInt(balances.qusdc6))
              return `You have ${qusdcText(balances.qusdc6)} in this wallet. Deposit that much or less.`;
            tx.start({
              title: `Deposit ${qusdcText(amount)}`,
              summary: [
                `Approve exactly ${qusdcText(amount)} for Fides (first signature, if needed)`,
                `Adds ${qusdcText(amount)} to your bond`,
                "Buyers see the new total on your page",
              ],
              run: async () => {
                const approval = await ensureAllowance(amount);
                if (approval && !approval.ok) return approval;
                return actions.deposit(amount);
              },
              onDone: after,
            });
            return null;
          }}
        />
        <AmountForm
          id="withdraw"
          title="Withdraw amount"
          button="Withdraw"
          hint={
            <>
              You can withdraw up to <span className={mono}>{qusdcText(free)}</span> now.
            </>
          }
          max={free > 0n ? qusdc(free).replace(/,/g, "") : undefined}
          onSubmit={(amount) => {
            if (amount > free)
              return `You can withdraw up to ${qusdcText(free)} now. The rest covers your open orders until they close.`;
            tx.start({
              title: `Withdraw ${qusdcText(amount)}`,
              summary: [`Sends ${qusdcText(amount)} from your bond to your wallet`, `Your bond becomes ${qusdcText(BigInt(seller.bond6) - amount)}`],
              run: () => actions.withdraw(amount),
              onDone: after,
            });
            return null;
          }}
        />
      </div>

      <section aria-labelledby="rule-title" className="grid gap-3 rounded-2xl bg-muted p-5 sm:p-6">
        <h2 id="rule-title" className="text-lg tracking-[-0.01em]">
          How your bond works
        </h2>
        <ul className="grid list-disc gap-2 pl-5 text-sm text-muted-foreground">
          <li>Every new order locks the same amount of your bond until it&apos;s delivered. The buyer&apos;s money still comes straight to you.</li>
          <li>If your free bond can&apos;t cover a price, that listing shows &quot;Bond full right now&quot; until an order closes or you top up.</li>
          <li>If you don&apos;t deliver by the deadline, the buyer can claim the price back from your bond.</li>
          <li>You can withdraw any part that isn&apos;t covering an open order, at any time. Nobody else can touch it, Fides included.</li>
        </ul>
        <Link href="/dashboard/orders" className="text-sm underline underline-offset-2">
          See your open orders
        </Link>
      </section>
      {tx.dialog}
    </div>
  );
}
