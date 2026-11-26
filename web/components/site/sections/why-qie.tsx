import Link from "next/link";

import { MARK_LEFT, MARK_SEAM } from "@/components/site/logo";
import { Reveal } from "@/components/site/reveal";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Figures measured on QIE mainnet on 26 Nov 2026 (notes/BUILD-PLAN.md §3) or fixed by the contract.
const stats = [
  { figure: "3.6", unit: "s", label: "between blocks on QIE Mainnet" },
  { figure: "<$0.0001", label: "network fee for one order" },
  { figure: "100", unit: "%", label: "of every open order covered by a bond", highlight: true },
  { figure: "0", label: "admin keys on the Fides contract" },
];

const sourceLink =
  "underline decoration-background/30 underline-offset-2 transition-colors hover:text-background hover:decoration-background focus-visible:outline-yellow";

export function WhyQie() {
  return (
    <section
      aria-labelledby="why-qie-title"
      className="relative overflow-hidden bg-foreground px-6 py-14 text-background sm:py-20"
    >
      {/* Oversized logo mark (logo.tsx geometry), bleeding off the bottom-right corner. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -bottom-24 size-[clamp(280px,42vw,560px)] overflow-hidden rounded-[12%] opacity-[0.05]"
      >
        <svg viewBox="0 0 28 28" className="block size-full">
          <rect width="28" height="28" className="fill-background" fillOpacity="0.5" />
          <path d={MARK_LEFT} className="fill-background" />
          <path d={MARK_SEAM} fill="none" strokeWidth="1.5" className="stroke-foreground" />
        </svg>
      </div>

      <div className="relative mx-auto max-w-[1200px]">
        <p className="mb-4 text-xs tracking-[.08em] text-background/60 uppercase">Why QIE</p>
        <h2
          id="why-qie-title"
          className="max-w-[34ch] text-[clamp(32px,4vw,52px)] leading-[1.05] font-normal tracking-[-0.018em] text-balance"
        >
          QIE planned trust bonds.
          <span className="block text-background/55">Fides makes them pay out.</span>
        </h2>

        <figure className="mt-10 max-w-[64ch] border-l-2 border-yellow pl-5">
          <blockquote className="text-lg text-background/85">
            “You lock QIE against your QIE ID to show you stand behind it. A bigger bond and a clean history build a
            stronger score… Trust bonds are planned and not live yet.”
          </blockquote>
          <figcaption className="mt-3 text-sm text-background/55">
            QIE&apos;s homepage. On Fides the bond is more than a signal: it pays the buyer back.
          </figcaption>
        </figure>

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
                  "font-mono text-[clamp(26px,4vw,52px)] leading-none tracking-[-0.03em] whitespace-nowrap tabular-nums",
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
            .qie names for identity · QUSDC for bonds and payments · QIE Wallet to sign · QIEDEX to get QUSDC
          </p>
          <Link
            href="/dashboard"
            className={cn(buttonVariants({ variant: "yellow" }), "focus-visible:ring-background/80")}
          >
            Start selling
          </Link>
        </div>

        <p className="mt-8 text-xs text-background/45">
          Source:{" "}
          <a href="https://qie.digital" target="_blank" rel="noreferrer" className={sourceLink}>
            qie.digital
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          . Block time and fee measured on QIE Mainnet, Nov 2026.
        </p>
      </div>
    </section>
  );
}
