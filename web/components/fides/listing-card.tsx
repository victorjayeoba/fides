import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Amount } from "@/components/dashboard/ui";
import { ListingImage } from "@/components/fides/listing-image";
import { buttonVariants } from "@/components/ui/button";
import { duration } from "@/lib/format";
import type { ListingView } from "@/lib/types";
import { cn } from "@/lib/utils";

/** One product on a seller page: image, title, price, delivery window and Buy (or why you can't). */
export function ListingCard({ listing, bonded }: { listing: ListingView; bonded: boolean }) {
  return (
    <article className="group/card flex min-w-0 flex-col rounded-xl border border-border bg-background p-3 transition-[translate,border-color,box-shadow] duration-200 ease-out focus-within:border-foreground/25 hover:border-foreground/25 hover:shadow-[0_10px_24px_-14px_rgba(12,10,8,.25)] motion-safe:focus-within:-translate-y-0.5 motion-safe:hover:-translate-y-0.5">
      <ListingImage listing={listing} />
      <h3 className="mt-3 line-clamp-2 px-1 leading-snug">{listing.title}</h3>
      <p className="mt-1 px-1">
        <Amount value6={listing.price6} />
      </p>
      <p className="mt-0.5 px-1 text-sm text-muted-foreground">Delivered within {duration(listing.deliveryWindow)}</p>
      <div className="mt-auto pt-3">
        {listing.covered ? (
          <Link
            href={`/pay/${listing.id}`}
            aria-label={`Buy ${listing.title}`}
            className={cn(buttonVariants({ variant: "yellow" }), "relative h-11 w-full")}
          >
            Buy
            {/* Appears on card hover/focus; absolutely placed so "Buy" stays put. */}
            <ArrowRight
              aria-hidden="true"
              className="absolute right-4 opacity-0 transition-[opacity,translate] duration-200 ease-out group-focus-within/card:opacity-100 group-hover/card:opacity-100 motion-safe:-translate-x-1 motion-safe:group-focus-within/card:translate-x-0 motion-safe:group-hover/card:translate-x-0"
            />
          </Link>
        ) : (
          <p className="grid h-11 place-items-center rounded-md border border-dashed border-border text-sm text-muted-foreground">
            {bonded ? "Bond full right now" : "Not bonded yet"}
          </p>
        )}
      </div>
    </article>
  );
}
