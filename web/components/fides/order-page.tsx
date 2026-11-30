"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, Loader2, ScanLine, ShieldCheck, X } from "lucide-react";
import { motion } from "motion/react";

import { useTx } from "@/components/dashboard/tx-dialog";
import { Amount, mono, panel } from "@/components/dashboard/ui";
import { codeKey } from "@/components/fides/checkout";
import { Countdown, Deadline, useNow } from "@/components/fides/countdown";
import { DeliveredStamp, Tick, shake } from "@/components/fides/delivered-stamp";
import { QrCode } from "@/components/fides/delivery-qr";
import { ListingImage } from "@/components/fides/listing-image";
import { OrderTimeline } from "@/components/fides/order-timeline";
import { StatusBadge } from "@/components/fides/order-status";
import { buttonVariants } from "@/components/ui/button";
import { actions, relayConfirm, signCodeMessage } from "@/lib/chain/write";
import { codeFromUrl, deriveCode, formatCode, hashCode, qrUrl } from "@/lib/code";
import { SITE_URL, qusdcText, sellerHandle, sellerLabel, whatsappUrl } from "@/lib/format";
import type { Hex, OrderView } from "@/lib/types";
import { useOrder } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { useWallet, walletActions } from "@/lib/wallet";

const subscribeHash = (fn: () => void) => {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
};
/** The URL fragment (`#c=…` on a rider's scan). Never reaches a server log. */
const useHash = () =>
  useSyncExternalStore(
    subscribeHash,
    () => window.location.hash,
    () => "",
  );

type Refresh = () => void;

// ── buyer ─────────────────────────────────────────────────────────────────────────────────────────

function DeliveryCode({ order }: { order: OrderView }) {
  const [code, setCode] = useState<Hex | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saved = (): Hex | null => {
    try {
      const c = window.localStorage.getItem(codeKey(order.salt)) as Hex | null;
      return c && hashCode(c) === order.codeHash ? c : null;
    } catch {
      return null;
    }
  };

  // Re-sign with the on-chain salt and check the hash; fall back to the copy saved at checkout (BUILD-PLAN §6).
  const reveal = async () => {
    setBusy(true);
    setError(null);
    let signed: Hex | null = null;
    let rejected = false;
    try {
      const c = deriveCode(await signCodeMessage(order.salt));
      if (hashCode(c) === order.codeHash) signed = c;
    } catch (e) {
      rejected = !!(e as { rejected?: boolean }).rejected;
    }
    const found = signed ?? saved();
    setBusy(false);
    if (found) return setCode(found);
    setError(
      rejected
        ? "You cancelled the signature. Sign to show your code."
        : "Open this order on the phone and wallet you paid with.",
    );
  };

  if (code)
    return (
      <div className="grid justify-items-center gap-3 rounded-2xl border border-border p-5 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.92, filter: "blur(6px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="w-full max-w-[260px]"
        >
          <QrCode text={qrUrl(window.location.origin, order.id, code)} label={`Delivery QR for order #${order.id}`} />
        </motion.div>
        <p data-testid="delivery-code" className={cn(mono, "text-[22px] tracking-[.05em]")}>
          {/* Characters fade in left to right; innerText stays the plain code (the e2e reads it). */}
          {[...formatCode(code)].map((ch, i) => (
            <motion.span
              key={i}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.15 + i * 0.02, duration: 0.15 }}
            >
              {ch}
            </motion.span>
          ))}
        </p>
        <p className="max-w-[34ch] text-sm text-muted-foreground">
          Only show this once you&apos;ve checked your item. Whoever scans it marks the order delivered.
        </p>
      </div>
    );

  return (
    <div className="grid gap-2">
      <button
        type="button"
        onClick={() => void reveal()}
        disabled={busy}
        className={cn(buttonVariants({ variant: "yellow", size: "lg" }), "h-14 w-full")}
      >
        {busy && <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
        Show delivery code
      </button>
      <p className="text-center text-xs text-muted-foreground">Your wallet signs a message. Free, no money moves.</p>
      {error && (
        <p role="alert" className="text-center text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function BuyerPanel({ order, whatsapp, refresh }: { order: OrderView; whatsapp: string | null; refresh: Refresh }) {
  const tx = useTx();
  const seller = sellerLabel(order.sellerName, order.seller);
  // Only the chain decides (read.ts uses the latest block time): a local chain can run ahead of this clock.
  const claimable = order.claimable;
  const wa =
    order.status === "open" &&
    whatsappUrl(
      whatsapp ?? undefined,
      `Hi, I paid for order #${order.id} on Fides: ${SITE_URL}/o/${order.id}`,
    );

  if (order.status !== "open")
    return (
      <p className="rounded-xl bg-muted px-4 py-3 text-sm">
        {order.status === "delivered"
          ? "Delivered. Enjoy it, and thanks for buying with Fides."
          : order.status === "claimed"
            ? `You claimed ${qusdcText(order.amount6)} back from ${seller}'s bond.`
            : `${seller} refunded ${qusdcText(order.amount6)} to you from their bond.`}
      </p>
    );

  return (
    <div className="grid gap-4">
      <DeliveryCode order={order} />

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() =>
            tx.start({
              title: "I received it",
              summary: [
                `Marks order #${order.id} delivered`,
                `Unlocks ${qusdcText(order.amount6)} of ${seller}'s bond`,
                "Only do this once you have the item",
              ],
              run: () => actions.confirmReceived(order.id),
              onDone: refresh,
            })
          }
          className={cn(buttonVariants({ variant: "outline" }), "h-11")}
        >
          <Check aria-hidden="true" />I received it
        </button>
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
            Message {seller} on WhatsApp
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        )}
      </div>

      {claimable ? (
        <div className="grid gap-2 rounded-xl bg-yellow/30 p-4">
          <p className="text-sm">
            The deadline passed with no delivery. Claim the full amount back from {seller}&apos;s bond.
          </p>
          <button
            type="button"
            onClick={() =>
              tx.start({
                title: `Claim ${qusdcText(order.amount6)}`,
                summary: [`Pays you ${qusdcText(order.amount6)} from ${seller}'s bond`, `Closes order #${order.id}`],
                run: () => actions.claim(order.id),
                onDone: refresh,
              })
            }
            className={cn(buttonVariants({ size: "lg" }), "h-12 w-full")}
          >
            Claim {qusdcText(order.amount6)}
          </button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Not delivered by <Deadline at={order.deadline} />? You can claim {qusdcText(order.amount6)} back here.
        </p>
      )}
      {tx.dialog}
    </div>
  );
}

// ── seller ────────────────────────────────────────────────────────────────────────────────────────

function SellerPanel({ order, refresh }: { order: OrderView; refresh: Refresh }) {
  const tx = useTx();
  if (order.status !== "open")
    return <p className="rounded-xl bg-muted px-4 py-3 text-sm">This order is closed. Nothing more to do.</p>;
  return (
    <div className="grid gap-3">
      {order.claimable && (
        <p className="rounded-xl bg-yellow/30 px-4 py-3 text-sm">
          The buyer can claim this order now. Deliver it and scan their code, or refund them.
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <Link href={`/dashboard/scan?order=${order.id}`} className={cn(buttonVariants({ size: "lg" }), "h-12")}>
          <ScanLine aria-hidden="true" />
          Scan buyer&apos;s code
        </Link>
        <button
          type="button"
          onClick={() =>
            tx.start({
              title: "Refund buyer",
              summary: [
                `Pays the buyer ${qusdcText(order.amount6)} back from your bond`,
                `Closes order #${order.id} as refunded`,
                "The 1 % Fides fee isn't returned",
              ],
              run: () => actions.refund(order.id),
              onDone: refresh,
            })
          }
          className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12")}
        >
          Refund buyer
        </button>
      </div>
      {tx.dialog}
    </div>
  );
}

// ── rider (URL has #c=…) ───────────────────────────────────────────────────────────────────────────

/** Confirm a delivery with the buyer's code: relayer first, own wallet as the fallback. Also used by /dashboard/scan. */
export function RiderPanel({ order, code, refresh }: { order: OrderView; code: Hex | null; refresh: Refresh }) {
  const tx = useTx();
  const wallet = useWallet();
  const [state, setState] = useState<"idle" | "sending" | "done" | "failed">("idle");
  const [error, setError] = useState<string | null>(null);
  const matches = !!code && hashCode(code) === order.codeHash;

  const succeed = () => {
    setState("done");
    if ("vibrate" in navigator) navigator.vibrate(30); // a tap in the rider's hand; phones only
    refresh();
  };

  const confirm = async () => {
    if (!code) return;
    setState("sending");
    setError(null);
    const r = await relayConfirm(order.id, code);
    if (r.ok) {
      succeed();
    } else {
      setState("failed");
      setError(r.error);
    }
  };

  const withWallet = () => {
    if (!code) return;
    if (wallet.status !== "connected") return walletActions.openPicker();
    tx.start({
      title: "Confirm delivery",
      summary: [`Marks order #${order.id} delivered with the buyer's code`, "You pay the network fee"],
      run: () => actions.confirmDelivery(order.id, code),
      onDone: succeed,
    });
  };

  const delivered = order.status === "delivered" || state === "done";
  const success = delivered && (state === "done" || matches);
  const seller = sellerLabel(order.sellerName, order.seller);
  const facts = (
    <>
      Order #{order.id} · {order.title} · <Amount value6={order.amount6} /> · seller {seller}
    </>
  );

  return (
    <section
      aria-labelledby="rider-title"
      className="relative isolate grid gap-4 overflow-hidden rounded-2xl border-2 border-foreground p-5 sm:p-6"
    >
      {success && (
        <motion.span
          aria-hidden="true"
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ delay: 0.25, duration: 0.3 }}
          className="pointer-events-none absolute inset-0 -z-10 bg-green-soft"
        />
      )}
      <h2 id="rider-title" className="text-[26px] leading-tight tracking-[-0.02em] text-balance sm:text-[32px]">
        Hand over the item only after this shows Delivered.
      </h2>

      {success ? (
        <motion.p
          role="status"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", duration: 0.3, bounce: 0.2 }}
          className="flex items-center gap-3 rounded-xl bg-green px-4 py-4 text-lg text-white"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/15">
            <Tick className="size-7" delay={0.15} />
          </span>
          <span>
            Delivered: order #{order.id}, {order.title}, seller {seller}.{" "}
            <Amount value6={order.amount6} className="[&_span]:text-white" /> of bond unlocked. Hand it over.
          </span>
        </motion.p>
      ) : delivered ? (
        <p role="alert" className="flex items-center gap-3 rounded-xl bg-destructive/10 px-4 py-4 text-destructive">
          <X aria-hidden="true" strokeWidth={2.5} className="size-6 shrink-0" />
          Order #{order.id}, {order.title}, was already delivered, and this code doesn&apos;t match it. Don&apos;t hand
          anything over.
        </p>
      ) : order.status !== "open" ? (
        <p role="alert" className="flex items-center gap-3 rounded-xl bg-destructive/10 px-4 py-4 text-destructive">
          <X aria-hidden="true" strokeWidth={2.5} className="size-6 shrink-0" />
          Order #{order.id}, {order.title}, was {order.status}. Don&apos;t hand over the item.
        </p>
      ) : !code || !matches ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-4 text-destructive">
          This code doesn&apos;t match order #{order.id} ({order.title}). Ask the buyer to show their delivery QR
          again.
        </p>
      ) : (
        <>
          <div className="rounded-xl border border-border bg-muted px-4 py-3">
            <p className="text-sm text-muted-foreground">Check this is the delivery you&apos;re holding:</p>
            <p className="mt-1 text-lg leading-snug text-balance">{facts}</p>
          </div>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={state === "sending"}
            className={cn(buttonVariants({ size: "lg" }), "h-14 w-full text-[17px]")}
          >
            {state === "sending" ? (
              <>
                <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
                Confirming on QIE…
              </>
            ) : (
              "Confirm delivery"
            )}
          </button>
          <p aria-live="polite" className="sr-only">
            {state === "sending" ? "Confirming on QIE…" : null}
          </p>
          {state === "failed" && (
            <motion.div {...shake} role="alert" className="grid gap-3 rounded-xl bg-destructive/10 p-4">
              <p className="text-sm text-destructive">{error}</p>
              <button
                type="button"
                onClick={withWallet}
                className={cn(buttonVariants({ variant: "outline" }), "h-11 justify-self-start bg-background")}
              >
                {wallet.status === "connected" ? "Confirm with my wallet" : "Use a wallet instead"}
              </button>
            </motion.div>
          )}
        </>
      )}
      {tx.dialog}
    </section>
  );
}

// ── page ──────────────────────────────────────────────────────────────────────────────────────────

/** Everything on /o/[id] that depends on the viewer: live status, buyer / seller / rider panels. */
export function OrderPage({
  initial,
  whatsapp,
  media,
}: {
  initial: OrderView;
  whatsapp: string | null;
  /** The listing's photo, if it has one. */
  media: string | null;
}) {
  const router = useRouter();
  const wallet = useWallet();
  const hash = useHash();
  const live = useOrder(initial.id, initial);
  const order = live.order ?? initial;
  const refresh = () => {
    live.reload();
    router.refresh();
    setTimeout(live.reload, 3_000); // a relayed confirm may land a block later
  };

  // When the countdown reaches zero, ask the chain whether the order is claimable yet.
  const now = useNow();
  const due = now !== null && now >= order.deadline && order.status === "open" && !order.claimable;
  const { reload } = live;
  useEffect(() => {
    if (due) reload();
  }, [due]); // eslint-disable-line react-hooks/exhaustive-deps -- once per crossing, not per render

  const rider = hash.includes("c=") ? codeFromUrl(hash) : null;
  const me = wallet.address?.toLowerCase();
  const isBuyer = !!me && me === order.buyer.toLowerCase();
  const isSeller = !!me && me === order.seller.toLowerCase();
  const seller = sellerLabel(order.sellerName, order.seller);

  return (
    <div className="mx-auto grid max-w-[640px] gap-6">
      <header className="relative grid gap-2">
        <DeliveredStamp key={order.status} status={order.status} className="absolute top-1 right-0" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[28px] leading-tight tracking-[-0.02em]">Order #{order.id}</h1>
          <StatusBadge status={order.status} testId="order-status" />
        </div>
        <div className="flex items-center gap-3">
          <ListingImage listing={{ media, title: order.title }} className="w-20 shrink-0 rounded-md sm:w-24" />
          <p className="min-w-0 text-lg">{order.title}</p>
        </div>
        <p className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
          <Amount value6={order.amount6} className="text-foreground" />
          <span aria-hidden="true">·</span>
          <span>
            from{" "}
            <Link
              href={`/s/${sellerHandle(order.sellerName, order.seller)}`}
              className="text-foreground underline-offset-2 hover:underline"
            >
              {seller}
            </Link>
          </span>
        </p>
        {order.status === "open" && !order.claimable && (
          <p className="text-sm text-muted-foreground">
            Deliver by <Deadline at={order.deadline} /> · <Countdown to={order.deadline} className={cn(mono, "text-foreground")} /> left
          </p>
        )}
        {order.status === "open" && (
          <p className="inline-flex items-start gap-2 text-sm text-green">
            <ShieldCheck aria-hidden="true" strokeWidth={1.75} className="mt-0.5 size-4 shrink-0" />
            Covered: {qusdcText(order.amount6)} of {seller}&apos;s bond is locked for this order.
          </p>
        )}
      </header>

      {rider ? (
        <RiderPanel order={order} code={rider.code} refresh={refresh} />
      ) : isBuyer ? (
        <BuyerPanel order={order} whatsapp={whatsapp} refresh={refresh} />
      ) : isSeller ? (
        <SellerPanel order={order} refresh={refresh} />
      ) : order.status === "open" && wallet.status !== "connecting" ? (
        <div className={cn(panel, "grid gap-3 p-5")}>
          <p className="text-sm text-muted-foreground">
            {wallet.address
              ? "This wallet isn't the buyer or the seller of this order."
              : "Bought this? Connect the wallet you paid with to show your delivery code."}
          </p>
          {!wallet.address && wallet.status !== "no-wallet" && (
            <button
              type="button"
              onClick={() => walletActions.openPicker()}
              className={cn(buttonVariants(), "h-11 justify-self-start")}
            >
              Connect wallet
            </button>
          )}
        </div>
      ) : null}

      <section aria-labelledby="timeline-title" className={cn(panel, "grid gap-4 p-5")}>
        <h2 id="timeline-title" className="text-lg tracking-[-0.01em]">
          Timeline
        </h2>
        <OrderTimeline order={order} />
      </section>

      <p className="text-center text-sm text-muted-foreground">
        <Link href="/orders" className="inline-flex min-h-11 items-center gap-1 hover:text-foreground">
          All my orders
          <ArrowUpRight aria-hidden="true" strokeWidth={1.75} className="size-3.5 rotate-45" />
        </Link>
      </p>
    </div>
  );
}
