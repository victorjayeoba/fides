import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { AlertTriangle, SearchX } from "lucide-react";

import { Amount, EmptyState } from "@/components/dashboard/ui";
import { Checkout } from "@/components/fides/checkout";
import { CoverageNote } from "@/components/fides/coverage-note";
import { ListingImage } from "@/components/fides/listing-image";
import { TrustCard } from "@/components/fides/trust-card";
import { buttonVariants } from "@/components/ui/button";
import { getFeeBps, getListingView, getSellerView } from "@/lib/chain/read";
import { duration, sellerHandle, sellerLabel } from "@/lib/format";
import { nameStoreSafe } from "@/lib/names";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Checkout" };

export default async function PayPage(props: PageProps<"/pay/[listingId]">) {
  await connection(); // live chain reads: render per request
  const raw = (await props.params).listingId;
  const id = Number(raw);
  const back = (
    <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
      What is Fides?
    </Link>
  );
  if (!Number.isInteger(id) || id <= 0)
    return <EmptyState icon={SearchX} title={`No listing #${raw}`} body="Check the link the seller sent you." action={back} className="mt-10" />;

  let listing, seller, feeBps = 0;
  try {
    [listing, feeBps] = await Promise.all([getListingView(id), getFeeBps()]);
    if (listing) seller = await getSellerView(listing.seller);
  } catch (error) {
    console.error("[pay]", error instanceof Error ? error.message : error);
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Couldn't read this listing from QIE"
        body="The network didn't answer. Refresh the page in a moment."
        className="mt-10"
      />
    );
  }
  if (!listing || !seller)
    return <EmptyState icon={SearchX} title={`No listing #${id}`} body="Check the link the seller sent you." action={back} className="mt-10" />;

  const name = sellerLabel(seller.name, seller.address);
  const sellerPath = `/s/${sellerHandle(seller.name, seller.address)}`;
  const bonded = BigInt(seller.bond6) > 0n;
  const nameStore = seller.name ? await nameStoreSafe(seller.name) : null; // cached by the name lookup

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start">
      <section aria-labelledby="item-title" className="grid gap-4">
        <ListingImage listing={listing} className="max-h-[320px] lg:max-h-none" />
        <div>
          <p className="text-sm text-muted-foreground">
            Sold by{" "}
            <Link href={sellerPath} className="text-foreground underline-offset-2 hover:underline">
              {name}
            </Link>
          </p>
          <h1 id="item-title" className="mt-1 text-[28px] leading-tight tracking-[-0.02em] text-balance">
            {listing.title}
          </h1>
          <p className="mt-2 text-xl">
            <Amount value6={listing.price6} />
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Delivered within {duration(listing.deliveryWindow)}</p>
        </div>
        <TrustCard seller={seller} nameStore={nameStore} compact />
      </section>

      <section aria-labelledby="checkout-title" className="grid gap-4">
        <h2 id="checkout-title" className="text-xl tracking-[-0.01em]">
          Checkout
        </h2>
        {!listing.active ? (
          <EmptyState
            icon={AlertTriangle}
            title="This listing is closed"
            body={`${name} isn't taking orders for it right now.`}
            action={
              <Link href={sellerPath} className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
                See {name}&apos;s other listings
              </Link>
            }
          />
        ) : !listing.covered ? (
          <EmptyState
            icon={AlertTriangle}
            title={bonded ? "Bond full right now" : "This seller hasn't bonded yet"}
            body={
              bonded
                ? `${name}'s bond is covering other open orders. Try again later, or ask them to top it up.`
                : `Orders open once ${name} locks a bond behind their name.`
            }
            action={
              <Link href={sellerPath} className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
                Back to {name}
              </Link>
            }
          />
        ) : (
          <>
            <CoverageNote amount6={listing.price6} seller={name} window={listing.deliveryWindow} />
            <Checkout listing={listing} sellerName={name} feeBps={feeBps} />
          </>
        )}
      </section>
    </div>
  );
}
