"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";

import { useCopy } from "@/components/dashboard/address-chip";
import { PageHeader } from "@/components/dashboard/page-header";
import { useDashboard } from "@/components/dashboard/seller-context";
import { PageSkeleton, Tile, label, mono, panel } from "@/components/dashboard/ui";
import { Countdown } from "@/components/fides/countdown";
import { QrCode } from "@/components/fides/delivery-qr";
import { GET_QIE_ID, QieIdBadge } from "@/components/fides/trust-card";
import { buttonVariants } from "@/components/ui/button";
import { SITE_URL, qusdc, qusdcText, sellerHandle, sellerLabel } from "@/lib/format";
import type { Address } from "@/lib/types";
import { usePoll } from "@/lib/use-api";
import { cn } from "@/lib/utils";

type Item = { key: string; pip: string; title: React.ReactNode; detail?: React.ReactNode; href: string; action: string };

/** Seller overview: bond tiles, what needs doing, and the shareable seller link. */
export function Overview() {
  const { seller, listings, orders, address } = useDashboard();
  const { copied, copy } = useCopy();
  // ponytail: polls with the page (10 s); the server caches names for 10 min, so it's a cheap hit
  const qieId = usePoll<{ store: Address | null }>(seller?.name ? `/api/names?name=${seller.name}` : null);
  if (!seller || !listings || !orders) return <PageSkeleton />;

  const bond = BigInt(seller.bond6);
  const free = BigInt(seller.free6);
  const active = listings.filter((l) => l.active);
  const cheapest = active.length ? active.reduce((m, l) => (BigInt(l.price6) < m ? BigInt(l.price6) : m), BigInt(active[0].price6)) : null;
  const open = orders.filter((o) => o.status === "open").sort((a, b) => a.deadline - b.deadline);
  const path = `/s/${sellerHandle(seller.name, address)}`;
  const link = `${SITE_URL}${path}`;

  const items: Item[] = [
    ...open.map<Item>((o) =>
      o.claimable
        ? {
            key: `o${o.id}`,
            pip: "bg-destructive",
            title: `Buyer can claim #${o.id} now: deliver or refund`,
            detail: `${o.title} · ${qusdcText(o.amount6)}`,
            href: `/o/${o.id}`,
            action: "Open",
          }
        : {
            key: `o${o.id}`,
            pip: "bg-open",
            title: (
              <>
                Deliver #{o.id} in <Countdown to={o.deadline} />
              </>
            ),
            detail: `${o.title} · ${qusdcText(o.amount6)}`,
            href: `/o/${o.id}`,
            action: "Open",
          },
    ),
    ...(bond === 0n
      ? [{ key: "bond", pip: "bg-offered", title: "Lock a bond so buyers can order", href: "/dashboard/bond", action: "Bond" }]
      : cheapest !== null && free < cheapest
        ? [
            {
              key: "low",
              pip: "bg-offered",
              title: "Free bond is below your cheapest listing: top up",
              detail: `Free ${qusdcText(free)} · cheapest ${qusdcText(cheapest)}`,
              href: "/dashboard/bond",
              action: "Top up",
            },
          ]
        : []),
    ...(listings.length === 0
      ? [{ key: "list", pip: "bg-offered", title: "Add your first listing", href: "/dashboard/listings?new=1", action: "New listing" }]
      : []),
    ...(!seller.name
      ? [
          {
            key: "name",
            pip: "bg-muted-foreground",
            title: "No QIE ID yet",
            detail: "Free in QIE Wallet. Buyers trust tunde.qie more than 0x9f3a…8c21.",
            href: GET_QIE_ID,
            action: "Get your QIE ID",
          },
        ]
      : []),
  ];

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Overview"
        description={
          qieId.data?.store ? <QieIdBadge name={seller.name} store={qieId.data.store} /> : sellerLabel(seller.name, address)
        }
        actions={
          <Link href={path} className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
            View your page
            <ArrowRight aria-hidden="true" />
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-4">
        <Tile title="Bonded" sub="QUSDC behind your name">
          {qusdc(seller.bond6)}
        </Tile>
        <Tile title="Locked in open orders" sub={`${seller.open} open ${seller.open === 1 ? "order" : "orders"}`}>
          {qusdc(seller.locked6)}
        </Tile>
        <Tile title="Free to cover" sub="new orders right now">
          {qusdc(seller.free6)}
        </Tile>
        <Tile title="Delivered · Claims" sub={`${seller.refunded} refunded`}>
          {seller.delivered} · {seller.claimed}
        </Tile>
      </div>

      <div className="grid gap-4 lg:grid-cols-[7fr_5fr]">
        <section aria-labelledby="needs-title" className={cn(panel, "grid content-start gap-2 px-4 py-3.5")}>
          <h2 id="needs-title" className={label}>
            Needs you
          </h2>
          {items.length === 0 ? (
            <p className="inline-flex items-center gap-2 py-3 text-sm text-muted-foreground">
              <Check aria-hidden="true" strokeWidth={2} className="size-4 text-green" />
              Nothing needs you right now.
            </p>
          ) : (
            <ul>
              {items.map((item, i) => {
                const ext = item.href.startsWith("http");
                return (
                  <li
                    key={item.key}
                    className={cn("grid grid-cols-[8px_minmax(0,1fr)_auto] items-center gap-3 py-2.5", i > 0 && "border-t border-border")}
                  >
                    <span aria-hidden="true" className={cn("size-2 rounded-full", item.pip)} />
                    <div className="min-w-0 text-sm">
                      <p>{item.title}</p>
                      {item.detail && <p className={cn(mono, "truncate text-xs text-muted-foreground")}>{item.detail}</p>}
                    </div>
                    <Link
                      href={item.href}
                      {...(ext ? { target: "_blank", rel: "noreferrer" } : {})}
                      className="inline-flex h-11 items-center gap-1 rounded-md border border-border bg-background px-3 text-xs hover:bg-muted"
                    >
                      {item.action}
                      {ext && <ArrowUpRight aria-hidden="true" strokeWidth={1.75} className="size-3" />}
                      {ext && <span className="sr-only">(opens in a new tab)</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="share-title" className={cn(panel, "grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_132px]")}>
          <div className="grid content-start gap-2">
            <h2 id="share-title" className={label}>
              Your seller page
            </h2>
            <p className={cn(mono, "text-sm break-all")}>{link}</p>
            <p className="text-sm text-muted-foreground">
              Put it in your bio. Print the QR for a market stall.
            </p>
            <div className="mt-1 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copy(link)}
                className={cn(buttonVariants(), "h-11")}
              >
                {copied ? "Copied" : "Copy link"}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Order from me on Fides, my bond covers you: ${link}`)}`}
                target="_blank"
                rel="noreferrer"
                className={cn(buttonVariants({ variant: "outline" }), "h-11")}
              >
                WhatsApp
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </div>
          </div>
          <div className="w-[132px] justify-self-start rounded-lg border border-border p-2">
            <QrCode text={link} label="QR code of your seller page" />
          </div>
        </section>
      </div>
    </div>
  );
}
