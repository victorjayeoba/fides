import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { AlertTriangle, ArrowUpRight, Package, SearchX, ShieldCheck } from "lucide-react";

import { AddressChip } from "@/components/dashboard/address-chip";
import { Amount, EmptyState, label, mono } from "@/components/dashboard/ui";
import { ListingCard } from "@/components/fides/listing-card";
import { StatusBadge } from "@/components/fides/order-status";
import { ShareButtons } from "@/components/fides/share-buttons";
import { TrustCard } from "@/components/fides/trust-card";
import { buttonVariants } from "@/components/ui/button";
import { ago, instagramUrl, qusdc, sellerLabel, shortAddress, whatsappUrl } from "@/lib/format";
import { nameStoreSafe } from "@/lib/names";
import { cn } from "@/lib/utils";

import { loadSeller } from "./load";

export async function generateMetadata(props: PageProps<"/s/[handle]">): Promise<Metadata> {
  const page = await loadSeller((await props.params).handle);
  if (page.kind !== "ok") return { title: page.handle };
  const s = page.seller;
  const name = sellerLabel(s.name, s.address);
  const description = `${qusdc(s.bond6)} QUSDC bonded · ${s.delivered} delivered · ${s.claimed} claims. If an order isn't delivered on time, the buyer is paid back from the bond.`;
  return { title: name, description, openGraph: { title: `${name} on Fides`, description } };
}

function Problem({ title, body, icon = SearchX }: { title: string; body: string; icon?: typeof SearchX }) {
  return (
    <EmptyState
      icon={icon}
      title={title}
      body={body}
      className="mt-10"
      action={
        <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
          What is Fides?
        </Link>
      }
    />
  );
}

export default async function SellerPage(props: PageProps<"/s/[handle]">) {
  await connection(); // live chain reads: render per request
  const page = await loadSeller((await props.params).handle);

  if (page.kind === "unknown")
    return (
      <Problem
        title={`No seller called ${page.handle}`}
        body="Check the spelling of the name. A seller page works with a .qie name or a wallet address."
      />
    );
  if (page.kind === "lookup-down")
    return (
      <Problem
        icon={AlertTriangle}
        title="Name lookup is down"
        body={`QIE's name service didn't answer for ${page.handle}. Try again in a moment, or open this seller by their wallet address.`}
      />
    );
  if (page.kind === "error")
    return (
      <Problem
        icon={AlertTriangle}
        title="Couldn't read this seller from QIE"
        body="The network didn't answer. Refresh the page in a moment."
      />
    );

  const { seller, listings, recent } = page;
  const name = sellerLabel(seller.name, seller.address);
  const bonded = BigInt(seller.bond6) > 0n;
  const wa = whatsappUrl(seller.profile.whatsapp);
  const ig = instagramUrl(seller.profile.instagram);
  const about = [seller.profile.about, seller.profile.city].filter(Boolean).join(" · ");
  const path = `/s/${seller.name ?? seller.address}`;
  const nameStore = seller.name ? await nameStoreSafe(seller.name) : null; // cached by the name lookup

  return (
    <div className="grid gap-8">
      {page.nameDown && (
        <p role="status" className="rounded-lg bg-yellow/30 px-4 py-2.5 text-sm">
          Name lookup is down: showing this seller by address.
        </p>
      )}

      <header className="grid gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className={cn("min-w-0 text-[30px] leading-tight tracking-[-0.02em] break-all", !seller.name && mono)}>
            {seller.name ?? shortAddress(seller.address)}
          </h1>
          {bonded && (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-green-soft px-3 text-xs text-green">
              <ShieldCheck aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
              Bonded on QIE
            </span>
          )}
        </div>
        <AddressChip address={seller.address} className="-ml-0.5 text-sm" />
        {about && <p className="max-w-[60ch] text-muted-foreground">{about}</p>}
        {(wa || ig) && (
          <div className="flex flex-wrap gap-2">
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
                WhatsApp
                <ArrowUpRight aria-hidden="true" strokeWidth={1.75} />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
            {ig && (
              <a href={ig} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
                Instagram
                <ArrowUpRight aria-hidden="true" strokeWidth={1.75} />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          </div>
        )}
      </header>

      <TrustCard seller={seller} nameStore={nameStore} />

      <section aria-labelledby="listings-title" className="grid gap-4">
        <h2 id="listings-title" className="text-xl tracking-[-0.01em]">
          For sale
        </h2>
        {listings.length === 0 ? (
          <EmptyState icon={Package} title={`${name} has nothing listed right now.`} body="Check back later." />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,160px),1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] sm:gap-4">
            {listings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} bonded={bonded} />
            ))}
          </div>
        )}
      </section>

      {recent.length > 0 && (
        <section aria-labelledby="recent-title" className="grid gap-3">
          <h2 id="recent-title" className="text-xl tracking-[-0.01em]">
            Recent orders
          </h2>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {recent.map((o) => (
              <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 text-sm">
                <div className="grid min-w-0 gap-1">
                  <span className="flex items-center gap-2">
                    <span className={mono}>#{o.id}</span>
                    <StatusBadge status={o.status} />
                  </span>
                  <span className="truncate text-xs text-muted-foreground">placed {ago(o.placedAt)}</span>
                </div>
                <Amount value6={o.amount6} className="whitespace-nowrap" />
              </li>
            ))}
          </ul>
          <p className={cn(label, "normal-case tracking-normal")}>Amounts only. Buyers stay private.</p>
        </section>
      )}

      <section aria-labelledby="share-title" className="grid gap-3 rounded-2xl bg-muted p-5">
        <h2 id="share-title" className="text-lg tracking-[-0.01em]">
          Share this seller
        </h2>
        <ShareButtons path={path} message={`${name} is bonded on Fides:`} />
      </section>
    </div>
  );
}
