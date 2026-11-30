"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { motion } from "motion/react";

import { Amount, ExplorerLink, Skeleton, label, mono, panel } from "@/components/dashboard/ui";
import { DeliveredStamp, Tick } from "@/components/fides/delivered-stamp";
import { QrCode } from "@/components/fides/delivery-qr";
import { ListingImage } from "@/components/fides/listing-image";
import { StatusBadge } from "@/components/fides/order-status";
import { CHAIN, explorerTx } from "@/lib/chain/config";
import { ago } from "@/lib/format";
import type { Hex, OrderStatus } from "@/lib/types";
import { usePoll } from "@/lib/use-api";
import { cn } from "@/lib/utils";

/** GET /api/judges */
type DeskOrder = {
  id: number;
  title: string;
  media: string | null;
  amount6: string;
  status: OrderStatus;
  placedTx: Hex | null;
  deadline: number;
};
type Desk = {
  order: DeskOrder | null;
  qrUrl: string | null;
  preparing: boolean;
  delivered: number;
  recent: { id: number; tx: Hex; deliveredAt?: number }[];
  demo: true;
};

const POLL_MS = 2_500;
const STAMP_MS = 4_000;

const STEPS = [
  <>Point your phone camera at the code.</>,
  <>
    Tap the link, then <span className="font-medium">Confirm delivery</span>. No wallet, no app, no gas.
  </>,
  <>
    Watch this screen: the order turns <span className="font-medium">Delivered</span> on QIE mainnet, and the
    seller&apos;s bond unlocks.
  </>,
];

/** The live desk on /judges: a real open order's delivery QR, flipping to Delivered when a judge's phone confirms it. */
export function JudgesDesk() {
  const { data, error } = usePoll<Desk>("/api/judges", undefined, POLL_MS);
  const [prev, setPrev] = useState<Desk | undefined>();
  const [watching, setWatching] = useState<DeskOrder | null>(null); // the open order on screen
  const [stamp, setStamp] = useState<DeskOrder | null>(null); // the one just delivered, stamped for STAMP_MS

  // Compare each answer with the last one while rendering (React's "storing information from previous renders").
  if (data !== prev) {
    setPrev(data);
    if (data) {
      const open = data.order?.status === "open" ? data.order : null;
      const delivered =
        data.recent.some((r) => r.id === watching?.id) ||
        (data.order?.id === watching?.id && data.order?.status === "delivered");
      if (watching && open?.id !== watching.id && delivered && stamp?.id !== watching.id) setStamp(watching);
      setWatching(open);
    }
  }

  useEffect(() => {
    if (!stamp) return;
    const timer = window.setTimeout(() => setStamp(null), STAMP_MS);
    return () => window.clearTimeout(timer);
  }, [stamp]);

  const open = data?.order?.status === "open" && data.qrUrl ? data.order : null;
  const shown: DeskOrder | null = stamp ? { ...stamp, status: "delivered" } : (open ?? data?.order ?? null);
  const stampTx = stamp && data?.recent.find((r) => r.id === stamp.id)?.tx;

  let box: React.ReactNode;
  if (stamp)
    box = (
      <div className="grid justify-items-center gap-4 px-2 text-center">
        <DeliveredStamp status="delivered" className="px-5 py-2 text-2xl" />
        <p className="flex items-center gap-2 text-xl">
          <Tick className="size-6 text-green" delay={0.2} />
          Order #{stamp.id} delivered
        </p>
        <p className="text-muted-foreground">Confirmed by a judge&apos;s phone, with no wallet.</p>
        {stampTx && (
          <ExplorerLink href={explorerTx(stampTx)} className="text-sm">
            Delivery transaction
          </ExplorerLink>
        )}
      </div>
    );
  else if (open && data?.qrUrl)
    box = (
      <motion.div key={open.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
        <QrCode text={data.qrUrl} label={`Delivery QR code for order #${open.id}`} className="w-[320px] max-w-full" />
      </motion.div>
    );
  else if (error)
    box = (
      <p role="alert" className="max-w-[30ch] text-center text-destructive">
        {error.message}
      </p>
    );
  else if (data)
    box = (
      <p className="flex max-w-[30ch] items-center gap-2 text-center text-muted-foreground">
        <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />
        Preparing the next order on {CHAIN.name}…
      </p>
    );
  else box = <Skeleton className="aspect-square w-[320px] max-w-full" />;

  return (
    <main className="mx-auto max-w-[1080px] px-4 pt-8 pb-20 sm:px-6 sm:pt-12">
      <p className="text-xs tracking-[.08em] text-muted-foreground uppercase">Live on {CHAIN.name}</p>
      <h1 className="mt-3 text-[clamp(30px,4vw,46px)] leading-[1.05] tracking-[-0.018em] text-balance">
        Judges&apos; desk · try Fides in 60 seconds
      </h1>
      <ol className="mt-6 grid gap-3 md:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={i} className={cn(panel, "flex gap-3 px-4 py-3.5")}>
            <span className={cn(mono, "grid size-7 shrink-0 place-items-center rounded-full bg-yellow text-sm")}>
              {i + 1}
            </span>
            <p className="text-[15px] leading-snug">{step}</p>
          </li>
        ))}
      </ol>

      <section
        aria-label="Live demo order"
        className="mt-6 grid items-start gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:gap-10"
      >
        <div
          aria-live="polite"
          className={cn(
            panel,
            "grid min-h-[354px] w-full place-items-center p-4 transition-colors duration-300 md:w-[354px]",
            stamp && "border-green bg-green-soft",
          )}
        >
          {box}
        </div>

        <div className="grid min-w-0 content-start gap-5">
          {shown ? (
            <div className="flex gap-4">
              <ListingImage listing={shown} className="w-28 shrink-0 sm:w-40" />
              <div className="grid min-w-0 content-start gap-1.5">
                <p className={cn(mono, "text-sm text-muted-foreground")}>Order #{shown.id}</p>
                <h2 className="text-xl leading-snug text-balance sm:text-2xl">{shown.title}</h2>
                <Amount value6={shown.amount6} className="text-lg" />
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
                  <StatusBadge status={shown.status} />
                  {shown.placedTx ? (
                    <ExplorerLink href={explorerTx(shown.placedTx)} className="text-muted-foreground">
                      Placed on {CHAIN.name}
                    </ExplorerLink>
                  ) : (
                    <span className="text-muted-foreground">Placed on {CHAIN.name}</span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <Skeleton className="h-28" />
          )}

          {open && data?.qrUrl && !stamp && (
            <a
              href={data.qrUrl}
              target="_blank"
              rel="noreferrer"
              className="link-slide justify-self-start border-b border-border pb-0.5"
            >
              Only have this device? Open the rider view →
            </a>
          )}

          <div className={cn(panel, "px-4 py-4")}>
            <p className="flex items-baseline gap-2">
              Deliveries confirmed at this desk:
              <motion.span
                key={data?.delivered}
                initial={{ scale: 1.4 }}
                animate={{ scale: 1 }}
                className={cn(mono, "inline-block text-2xl")}
              >
                {data?.delivered ?? "–"}
              </motion.span>
            </p>
            {!!data?.recent.length && (
              <ul className="mt-3 grid gap-1.5 border-t border-border pt-3 text-sm">
                <li className={label}>Latest</li>
                {data.recent.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-3">
                    <span className={mono}>#{r.id}</span>
                    <StatusBadge status="delivered" />
                    {r.deliveredAt && <span className="text-muted-foreground">{ago(r.deliveredAt)}</span>}
                    <ExplorerLink href={explorerTx(r.tx)} className="ml-auto text-muted-foreground">
                      Tx
                    </ExplorerLink>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {error && open && (
            <p className="text-xs text-muted-foreground">QIE didn&apos;t answer the last check. Retrying…</p>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">
            Demo orders between our own team wallets: the seller and buyer are ours, and they&apos;re listed as team on{" "}
            <Link href="/traction" className="underline underline-offset-2">
              /traction
            </Link>
            . The delivery and the bond unlocking are real mainnet transactions.
          </p>
        </div>
      </section>
    </main>
  );
}
