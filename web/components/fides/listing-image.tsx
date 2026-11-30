"use client";

import { useState } from "react";
import { ShoppingBag } from "lucide-react";

import type { ListingView } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Listing cover photo (4:3), or a quiet bag-icon placeholder when there's none or the seller's URL fails. */
export function ListingImage({ listing, className }: { listing: Pick<ListingView, "media" | "title">; className?: string }) {
  // Remember which URL failed, so a new URL (e.g. typed in the New listing preview) gets its own try.
  const [failed, setFailed] = useState<string | null>(null);
  const src = listing.media && listing.media !== failed ? listing.media : null;
  return (
    <div className={cn("relative aspect-[4/3] overflow-hidden rounded-lg bg-muted", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- any seller-hosted URL; next/image needs fixed hosts
        <img
          src={src}
          alt={listing.title}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(src)}
          className="size-full object-cover transition-transform duration-400 ease-out motion-safe:group-focus-within/card:scale-[1.04] motion-safe:group-hover/card:scale-[1.04]"
        />
      ) : (
        <span aria-hidden="true" className="grid size-full place-items-center bg-gradient-to-br from-muted to-[#ecebe7]">
          <ShoppingBag strokeWidth={1.25} className="size-[22%] max-h-10 max-w-10 text-muted-foreground/45" />
        </span>
      )}
    </div>
  );
}
