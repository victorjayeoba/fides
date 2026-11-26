import Link from "next/link";

import { Reveal } from "@/components/site/reveal";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Facts only from docs/LANDING.md Section 6 "Facts and sources".
const stats = [
  { figure: "3", unit: "s", label: "to finality" },
  { figure: "10,000+", label: "transactions per second" },
  { figure: "62", unit: "days", label: "how far ahead repayment can be scheduled", highlight: true },
  { figure: "0", label: "bots or keepers needed at maturity" },
];

const sourceLink =
  "underline decoration-background/30 underline-offset-2 transition-colors hover:text-background hover:decoration-background focus-visible:outline-yellow";

function SourceLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={sourceLink}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export function WhyHedera() {
  return (
    <section
      aria-labelledby="why-hedera-title"
      className="relative overflow-hidden bg-foreground px-6 py-14 text-background sm:py-20"
    >
      {/* Oversized logo mark (logo.tsx geometry), bleeding off the bottom-right corner. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -bottom-24 size-[clamp(280px,42vw,560px)] overflow-hidden rounded-[12%] opacity-[0.04]"
      >
        <svg viewBox="0 0 28 28" className="block size-full">
          <rect width="28" height="28" className="fill-background" fillOpacity="0.5" />
          <path d="M28 0V28H0Z" className="fill-background" />
          <path d="M-2 30L30-2" strokeWidth="2.4" className="stroke-foreground" />
        </svg>
      </div>

      <div className="relative mx-auto max-w-[1200px]">
        <p className="mb-4 text-xs tracking-[.08em] text-background/60 uppercase">Why Hedera</p>
        <h2
          id="why-hedera-title"
          className="max-w-[34ch] text-[clamp(32px,4vw,52px)] leading-[1.05] font-normal tracking-[-0.018em] text-balance"
        >
          Built for money that
          <span className="block text-background/55">has to arrive on time.</span>
        </h2>

        <dl className="mt-12 grid grid-cols-2 border-y border-background/15 md:grid-cols-4">
          {stats.map((stat, i) => (
            <Reveal
              key={stat.label}
              delay={i * 0.08}
              className={cn(
                "flex min-w-0 flex-col-reverse gap-3 border-background/15 py-6 pr-4 sm:py-8",
                i < 2 && "border-b md:border-b-0",
                i % 2 === 1 && "border-l",
                i === 2 && "md:border-l",
                i === 0 || i === 2 ? "pl-0" : "pl-4 sm:pl-6",
                i === 2 && "md:pl-6",
              )}
            >
              {/* two-line label height on every stat so the figures share a baseline */}
              <dt className="min-h-15 max-w-[22ch] text-sm text-background/60 md:min-h-10">{stat.label}</dt>
              <dd
                className={cn(
                  "font-mono text-[clamp(32px,4.5vw,56px)] leading-none tracking-[-0.03em] whitespace-nowrap tabular-nums",
                  stat.highlight && "text-yellow",
                )}
              >
                {stat.figure}
                {"unit" in stat && (
                  <span className="ml-2 font-sans text-[0.4em] tracking-normal opacity-70">{stat.unit}</span>
                )}
              </dd>
            </Reveal>
          ))}
        </dl>

        <div className="mt-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <p className="max-w-[60ch] text-background/70">
            Fees priced in US dollars · aBFT security · Governed by a council of global organisations
          </p>
          <Link
            href="/dashboard"
            className={cn(buttonVariants({ variant: "yellow" }), "focus-visible:ring-background/80")}
          >
            Open dashboard
          </Link>
        </div>

        <p className="mt-8 text-xs text-background/45">
          Sources: <SourceLink href="https://hedera.com">hedera.com</SourceLink>;{" "}
          <SourceLink href="https://docs.hedera.com/hedera/core-concepts/scheduled-transaction">
            Hedera docs on scheduled transactions
          </SourceLink>
          .
        </p>
      </div>
    </section>
  );
}
