"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Loader2, Wallet, X } from "lucide-react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";

import { Tick, shake } from "@/components/fides/delivered-stamp";

import { buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CHAIN, explorerTx } from "@/lib/chain/config";
import { shortHash } from "@/lib/format";
import type { TxResult } from "@/lib/types";
import { cn } from "@/lib/utils";

type Phase = "wallet" | "submitting" | "done" | "failed" | "rejected";
type TxOk = Extract<TxResult, { ok: true }>;

export interface TxRequest<R extends TxResult = TxResult> {
  /** Dialog title = the action, e.g. "Pay 40.00 QUSDC". */
  title: string;
  /** What will happen, shown before signing. */
  summary: string[];
  /** Label on the confirm button in the wallet step. Keep "Confirm" unless there's a reason (e2e relies on it). */
  confirmLabel?: string;
  /** Hint under the summary. Defaults to the wallet note. */
  hint?: string;
  /** Performs the write: signed in the wallet (or sent by the relayer) and confirmed on QIE. */
  run: () => Promise<R>;
  /** Called after the user closes a successful dialog. */
  onDone?: (result: R & TxOk) => void;
}

function HashLink({ hash }: { hash: string }) {
  if (!CHAIN.explorer) return <span className="font-mono text-xs text-muted-foreground">{shortHash(hash)}</span>;
  return (
    <a
      href={explorerTx(hash)}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground"
    >
      {shortHash(hash)} · QIE explorer
      <ArrowUpRight aria-hidden="true" strokeWidth={1.75} className="size-3" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** "2.3" counting up from 0.0 in 300 ms. */
function CountUp({ to }: { to: number }) {
  const v = useMotionValue(0);
  const text = useTransform(v, (n) => n.toFixed(1));
  useEffect(() => {
    const c = animate(v, to, { duration: 0.3, ease: "easeOut" });
    return () => c.stop();
  }, [v, to]);
  return <motion.span className="tabular-nums">{text}</motion.span>;
}

/**
 * The one transaction dialog for every write. Awaits the wallet and the receipt, then shows what changed.
 * Usage: `const tx = useTx();` → `tx.start({ title, summary, run })` → render `{tx.dialog}`.
 */
export function useTx() {
  const [request, setRequest] = useState<TxRequest | null>(null);
  const dialog = request ? (
    <TxDialog key={request.title + request.summary.join()} request={request} onClose={() => setRequest(null)} />
  ) : null;
  return { start: <R extends TxResult>(r: TxRequest<R>) => setRequest(r as unknown as TxRequest), dialog };
}

function TxDialog({ request, onClose }: { request: TxRequest; onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>("wallet");
  const [result, setResult] = useState<TxResult | null>(null);
  const [seconds, setSeconds] = useState("0.0");

  const sign = async () => {
    setPhase("submitting");
    const startedAt = Date.now();
    let r: TxResult;
    try {
      r = await request.run();
    } catch (error) {
      r = { ok: false, error: error instanceof Error ? error.message : "The transaction failed." };
    }
    setSeconds((((r.ok && r.confirmedMs) || Date.now() - startedAt) / 1000).toFixed(1));
    setResult(r);
    setPhase(r.ok ? "done" : r.rejected ? "rejected" : "failed");
  };

  const close = () => {
    if (phase === "submitting") return;
    if (result?.ok) request.onDone?.(result);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent showCloseButton={phase !== "submitting"} className="gap-0 sm:max-w-[440px]">
        <DialogTitle className="text-lg font-normal tracking-[-0.01em]">{request.title}</DialogTitle>
        <DialogDescription className="sr-only">Transaction status</DialogDescription>

        <div className="mt-4 grid gap-4" aria-live="polite">
          {phase === "wallet" && (
            <>
              <ul className="grid gap-1.5 rounded-lg bg-muted p-3.5 text-sm">
                {request.summary.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <div className="flex items-start gap-3 text-sm">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border">
                  <Wallet aria-hidden="true" strokeWidth={1.75} className="size-4" />
                </span>
                <p className="text-muted-foreground">
                  {request.hint ?? "Your wallet opens next. Check the amounts before approving."}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className={cn(buttonVariants({ variant: "outline" }), "h-11")}
                >
                  Cancel
                </button>
                <button type="button" onClick={() => void sign()} className={cn(buttonVariants(), "h-11")}>
                  {request.confirmLabel ?? "Confirm"}
                </button>
              </div>
            </>
          )}

          {phase === "submitting" && (
            <div className="flex items-center gap-3 py-4 text-sm">
              <Loader2 aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" />
              Confirm in your wallet, then sending to QIE…
            </div>
          )}

          {phase === "done" && result?.ok && (
            <>
              <p className="inline-flex items-center gap-2 text-green">
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", duration: 0.3, bounce: 0.4 }}
                  className="grid size-6 place-items-center rounded-full bg-green-soft"
                >
                  <Tick className="size-3.5" delay={0.12} />
                </motion.span>
                <span>
                  Confirmed in <CountUp to={Number(seconds)} /> s
                </span>
              </p>
              {result.changes.length > 0 && (
                <ul className="grid gap-1.5 rounded-lg border border-border p-3.5 text-sm">
                  {result.changes.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
              <div className="flex items-center justify-between gap-3">
                <HashLink hash={result.hash} />
                <button type="button" onClick={close} className={cn(buttonVariants(), "h-11 min-w-24")}>
                  Done
                </button>
              </div>
            </>
          )}

          {phase === "failed" && result && !result.ok && (
            <>
              <p className="flex items-start gap-2 text-destructive">
                <motion.span {...shake} className="grid size-6 shrink-0 place-items-center rounded-full bg-destructive/10">
                  <X aria-hidden="true" strokeWidth={2.5} className="size-3.5" />
                </motion.span>
                {result.error}
              </p>
              {result.hash ? (
                <p className="text-sm text-muted-foreground">
                  The transaction reverted: nothing moved apart from the network fee. <HashLink hash={result.hash} />
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">Nothing was sent.</p>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={close} className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
                  Close
                </button>
                <button type="button" onClick={() => setPhase("wallet")} className={cn(buttonVariants(), "h-11")}>
                  Try again
                </button>
              </div>
            </>
          )}

          {phase === "rejected" && (
            <>
              <p className="text-sm">You rejected the request in your wallet. Nothing was sent.</p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={close} className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
                  Close
                </button>
                <button type="button" onClick={() => setPhase("wallet")} className={cn(buttonVariants(), "h-11")}>
                  Try again
                </button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
