import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { order, tunde } from "@/components/site/fragments/illustration";
import { fragmentCard, mono } from "@/components/site/fragments/styles";
import { Reveal } from "@/components/site/reveal";
import { SectionHeading } from "@/components/site/section-heading";
import { buttonVariants } from "@/components/ui/button";
import { ADDRESSES, explorerAddress } from "@/lib/chain/config";
import { cn } from "@/lib/utils";

/** Grey bento card: two-tone title top, product fragment anchored to the bottom, whole card clickable. */
function FeatureCard({
  lead,
  trail,
  href,
  linkLabel,
  className,
  children,
}: {
  lead: string;
  trail: string;
  href: string;
  linkLabel: string;
  className?: string;
  children: React.ReactNode;
}) {
  const external = href.startsWith("http");
  return (
    <div
      className={cn(
        "group relative flex min-w-0 flex-col gap-8 overflow-hidden rounded-2xl bg-muted p-5 transition-colors hover:bg-[#F1F0EC] sm:p-8",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <h3 className="max-w-[20ch] text-[22px] leading-tight tracking-[-0.01em] text-balance">
          {lead} <span className="text-muted-foreground">{trail}</span>
        </h3>
        <Link
          href={href}
          aria-label={linkLabel}
          {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
          className="grid size-9 shrink-0 place-items-center rounded-md border border-border bg-card transition-colors group-hover:border-foreground after:absolute after:inset-0 after:rounded-2xl"
        >
          <ArrowUpRight aria-hidden="true" strokeWidth={1.75} className="size-4" />
        </Link>
      </div>
      <div className="mt-auto">{children}</div>
    </div>
  );
}

function BondMeter() {
  return (
    <div className={cn(fragmentCard, "p-5")}>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-xs tracking-[.07em] text-muted-foreground uppercase">tunde.qie · bond</span>
        <span className={mono}>100.00 QUSDC</span>
      </div>
      <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-border">
        <span className="h-full w-[40%] bg-foreground" />
        <span className="h-full w-[60%] bg-green" />
      </div>
      <div className="mt-2.5 flex justify-between gap-3 text-sm">
        <span>
          <span className={mono}>40.00</span> <span className="text-muted-foreground">locked in open orders</span>
        </span>
        <span>
          <span className={mono}>60.00</span> <span className="text-muted-foreground">free</span>
        </span>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2.5 text-sm">
        <span>
          New order of <span className={mono}>70.00</span>
        </span>
        <span className="text-muted-foreground">Bond full right now</span>
      </div>
    </div>
  );
}

function CodeDerivation() {
  const rows = [
    { label: "You sign", value: "“Fides delivery code…”", hint: "free, no gas" },
    { label: "Your code", value: order.code },
    { label: "On-chain", value: "only its hash" },
  ];
  return (
    <dl className={cn(fragmentCard, "divide-y divide-border px-5 py-1.5 text-sm")}>
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-3 py-2.5">
          <dt className="text-muted-foreground">
            {row.label}
            {row.hint && (
              <span className="ml-2 inline-flex items-center gap-1 text-xs text-green">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-green" />
                {row.hint}
              </span>
            )}
          </dt>
          <dd className={cn(mono, "truncate text-right")}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function NoKeys() {
  return (
    <dl className={cn(fragmentCard, "grid grid-cols-2 gap-px overflow-hidden bg-border text-sm")}>
      {[
        ["Owner", "None"],
        ["Pause switch", "None"],
        ["Upgrades", "None"],
        ["Fee", "1 %, fixed"],
      ].map(([k, v]) => (
        <div key={k} className="bg-card px-4 py-3">
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="mt-0.5">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function RecordCard() {
  return (
    <div className={cn(fragmentCard, "p-5")}>
      <p className="text-[15px]">{tunde.name}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        <span className={mono}>48</span> delivered · <span className={mono}>0</span> claims · since Sep 2026
      </p>
      <p className="mt-4 rounded-lg bg-muted px-3 py-2.5 text-sm">
        Any app can read it from the chain. <span className="text-muted-foreground">GET /api/v1/sellers/…</span>
      </p>
    </div>
  );
}

function RiderScreen() {
  return (
    <div className={cn(fragmentCard, "p-5")}>
      <p className={cn(mono, "text-xs text-muted-foreground")}>fides…/o/12#c=K7QM…</p>
      <div className="mt-3 flex h-10 items-center justify-center rounded-md bg-primary text-sm text-primary-foreground">
        Confirm delivery
      </div>
      <p className="mt-3 text-sm leading-snug">Hand over the item only after this shows Delivered.</p>
      <p className="mt-2 text-xs text-muted-foreground">No wallet and no app needed.</p>
    </div>
  );
}

export function Features() {
  return (
    <section aria-labelledby="features-title" className="px-6 py-14 sm:py-20">
      <div className="mx-auto max-w-[1200px]">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            id="features-title"
            eyebrow="What it does"
            lead="Trust you can check."
            trail="Not trust you have to give."
          />
          <Link href="/dashboard" className={cn(buttonVariants(), "shrink-0")}>
            Start selling
          </Link>
        </div>

        <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-12">
          <Reveal className="md:col-span-7">
            <FeatureCard
              lead="Open orders never exceed"
              trail="the bond."
              href="#how"
              linkLabel="See how the bond covers each order"
              className="h-full min-h-[340px]"
            >
              <BondMeter />
            </FeatureCard>
          </Reveal>

          <Reveal delay={0.06} className="md:col-span-5">
            <FeatureCard
              lead="Your delivery code comes from your wallet,"
              trail="and is never stored."
              href="#how"
              linkLabel="See how the delivery code settles an order"
              className="h-full min-h-[340px]"
            >
              <CodeDerivation />
            </FeatureCard>
          </Reveal>

          <Reveal delay={0.12} className="md:col-span-4">
            <FeatureCard
              lead="No admin keys."
              trail="Nobody can touch the bonds, us included."
              href={explorerAddress(ADDRESSES.fides)}
              linkLabel="Read the Fides contract on the QIE explorer (opens in a new tab)"
              className="h-full min-h-[320px]"
            >
              <NoKeys />
            </FeatureCard>
          </Reveal>

          <Reveal delay={0.18} className="md:col-span-4">
            <FeatureCard
              lead="Your record follows"
              trail="your .qie name."
              href="#developers"
              linkLabel="See the trust API"
              className="h-full min-h-[320px]"
            >
              <RecordCard />
            </FeatureCard>
          </Reveal>

          <Reveal delay={0.24} className="md:col-span-4">
            <FeatureCard
              lead="Riders confirm"
              trail="with just a phone camera."
              href="#how"
              linkLabel="See how a rider confirms delivery"
              className="h-full min-h-[320px]"
            >
              <RiderScreen />
            </FeatureCard>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
