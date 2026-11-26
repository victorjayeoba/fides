"use client";

import { useEffect, useState } from "react";

import { TxCard } from "@/components/site/fragments/tx-card";
import { Reveal } from "@/components/site/reveal";
import { SectionHeading } from "@/components/site/section-heading";
import { CHAIN } from "@/lib/chain/config";
import type { ActivityItem } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Infinite CSS marquee: the list is rendered twice and the row slides -50%. The copy is inert so links aren't tabbed twice. */
function MarqueeRow({
  items,
  now,
  reverse,
  className,
}: {
  items: ActivityItem[];
  now: number;
  reverse?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex w-max focus-within:[animation-play-state:paused] hover:[animation-play-state:paused]",
        reverse ? "animate-marquee-reverse" : "animate-marquee",
        className,
      )}
    >
      {[false, true].map((copy) => (
        <ul key={String(copy)} aria-hidden={copy || undefined} inert={copy} className="flex shrink-0 gap-4 pr-4">
          {items.map((item) => (
            <li key={`${item.tx}-${item.kind}`}>
              <TxCard item={item} now={now} />
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

/** Live Fides events from /api/activity. Renders nothing until real events exist: never fake transactions. */
export function Receipts() {
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch("/api/activity")
      .then((r) => (r.ok ? r.json() : null))
      .then((json: unknown) => {
        const list = Array.isArray(json) ? json : ((json as { items?: unknown } | null)?.items ?? null);
        if (alive && Array.isArray(list)) {
          setNow(Date.now() / 1000);
          setItems(list as ActivityItem[]);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!items || items.length === 0) return null;
  const half = Math.ceil(items.length / 2);
  const two = items.length >= 6;

  return (
    <section id="proof" aria-labelledby="receipts-title" className="scroll-mt-16 px-6 py-14 sm:py-20">
      <div className="mx-auto max-w-[1200px]">
        <Reveal className="flex flex-col items-center">
          <SectionHeading
            id="receipts-title"
            align="center"
            lead="Every bond and order is on the record."
            body="Live from the Fides contract. Each card is a transaction you can open on the QIE explorer."
          />
          <span className="mt-5 inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-xs">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-green motion-safe:animate-live" />
            Live on {CHAIN.name}
          </span>
        </Reveal>

        <Reveal delay={0.06} className="mt-12">
          <div className="flex flex-col gap-4 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] py-2 motion-reduce:hidden">
            <MarqueeRow items={two ? items.slice(0, half) : items} now={now} />
            {two && <MarqueeRow items={items.slice(half)} now={now} reverse className="hidden sm:flex" />}
          </div>

          <ul className="hidden grid-cols-[minmax(0,1fr)] gap-4 motion-reduce:grid sm:grid-cols-2 lg:grid-cols-3">
            {items.slice(0, 6).map((item) => (
              <li key={`${item.tx}-${item.kind}`} className="min-w-0">
                <TxCard item={item} now={now} className="w-full" />
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
