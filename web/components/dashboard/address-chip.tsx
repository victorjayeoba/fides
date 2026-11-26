"use client";

import { useState } from "react";
import { ArrowUpRight, Check, Copy } from "lucide-react";

import { mono } from "@/components/dashboard/ui";
import { explorerAddress } from "@/lib/chain/config";
import { shortAddress } from "@/lib/format";
import { cn } from "@/lib/utils";

export function useCopy() {
  const [copied, setCopied] = useState(false);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard blocked (insecure context / permission): nothing to do
    }
  };
  return { copied, copy };
}

/** Address with copy button and explorer link. */
export function AddressChip({ address, you, className }: { address: string; you?: boolean; className?: string }) {
  const { copied, copy } = useCopy();
  const icon = "grid size-11 place-items-center rounded sm:size-8 text-muted-foreground hover:bg-muted hover:text-foreground";
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)}>
      {you && <span className="mr-1 text-muted-foreground">you</span>}
      <span className={mono}>{shortAddress(address)}</span>
      <button type="button" onClick={() => void copy(address)} className={icon}>
        {copied ? (
          <Check aria-hidden="true" strokeWidth={2} className="size-3.5 text-green" />
        ) : (
          <Copy aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
        )}
        <span className="sr-only">{copied ? "Copied" : "Copy address"}</span>
      </button>
      <a href={explorerAddress(address)} target="_blank" rel="noreferrer" className={icon}>
        <ArrowUpRight aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
        <span className="sr-only">View on the QIE explorer (opens in a new tab)</span>
      </a>
    </span>
  );
}
