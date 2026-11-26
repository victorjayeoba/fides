import Link from "next/link";

import { Amount } from "@/components/dashboard/ui";
import { ListingImage } from "@/components/fides/listing-image";
import { buttonVariants } from "@/components/ui/button";
import { duration } from "@/lib/format";
import type { ListingView } from "@/lib/types";
import { cn } from "@/lib/utils";

/** One product on a seller page: image, title, price, delivery window and Buy (or why you can't). */
export function ListingCard({ listing, bonded }: { listing: ListingView; bonded: boolean }) {
  return (
    <article className="flex min-w-0 flex-col rounded-xl border border-border bg-background p-3">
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
            className={cn(buttonVariants({ variant: "yellow" }), "h-11 w-full")}
          >
            Buy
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
