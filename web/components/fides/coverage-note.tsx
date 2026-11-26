"use client";

import { ShieldCheck } from "lucide-react";

import { Amount } from "@/components/dashboard/ui";
import { useNow } from "@/components/fides/countdown";
import { deadlineText } from "@/lib/format";

/** Checkout's promise in one sentence: what gets locked for the buyer, and until when. */
export function CoverageNote({ amount6, seller, window }: { amount6: string; seller: string; window: number }) {
  const now = useNow();
  return (
    <div className="flex items-start gap-3 rounded-xl bg-green-soft px-4 py-3.5 text-sm">
      <ShieldCheck aria-hidden="true" strokeWidth={1.75} className="mt-0.5 size-4 shrink-0 text-green" />
      <p>
        When you pay, <Amount value6={amount6} /> of {seller}&apos;s bond is locked for you. Not delivered by{" "}
        <span className="whitespace-nowrap">{now === null ? "the deadline" : deadlineText(now + window)}</span>? Claim it
        back on your order page.
      </p>
    </div>
  );
}
