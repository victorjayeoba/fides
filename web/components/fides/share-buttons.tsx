"use client";

import { Check, Link2 } from "lucide-react";

import { useCopy } from "@/components/dashboard/address-chip";
import { buttonVariants } from "@/components/ui/button";
import { SITE_URL } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Copy the link, or share it to WhatsApp with a short message. `path` is made absolute in the browser. */
export function ShareButtons({ path, message }: { path: string; message: string }) {
  const { copied, copy } = useCopy();
  const url = () => `${SITE_URL}${path}`;

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => void copy(url())}
        className={cn(buttonVariants({ variant: "outline" }), "h-11")}
      >
        {copied ? <Check aria-hidden="true" className="text-green" /> : <Link2 aria-hidden="true" />}
        {copied ? "Link copied" : "Copy link"}
      </button>
      <button
        type="button"
        onClick={() =>
          window.open(`https://wa.me/?text=${encodeURIComponent(`${message} ${url()}`)}`, "_blank", "noreferrer")
        }
        className={cn(buttonVariants({ variant: "outline" }), "h-11")}
      >
        Share on WhatsApp
        <span className="sr-only">(opens in a new tab)</span>
      </button>
    </div>
  );
}
