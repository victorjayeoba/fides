"use client";

import { useState } from "react";

import type { ListingView } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Listing image, or a tile with the title's first letter (also when the seller's URL fails to load). */
export function ListingImage({ listing, className }: { listing: Pick<ListingView, "media" | "title">; className?: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className={cn("relative aspect-[4/3] overflow-hidden rounded-lg bg-muted", className)}>
      {listing.media && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element -- any seller-hosted URL; next/image needs fixed hosts
        <img
          src={listing.media}
          alt={listing.title}
          loading="lazy"
          onError={() => setBroken(true)}
          className="size-full object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="grid size-full place-items-center text-[44px] tracking-[-0.02em] text-muted-foreground uppercase"
        >
          {listing.title.trim().charAt(0) || "·"}
        </span>
      )}
    </div>
  );
}
