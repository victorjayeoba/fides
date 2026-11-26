import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { LogoMark } from "@/components/site/logo";
import { Reveal } from "@/components/site/reveal";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function FinalCta() {
  return (
    <section id="console" aria-labelledby="final-cta-title" className="scroll-mt-16 px-6 py-14 sm:py-20">
      <div className="mx-auto max-w-[1200px]">
        <Reveal className="relative overflow-hidden rounded-3xl bg-muted px-6 py-20 text-center sm:py-24">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -bottom-20 opacity-5">
            <LogoMark className="size-[340px] rounded-[73px]" />
          </div>

          <div className="relative">
            <h2
              id="final-cta-title"
              className="text-[clamp(36px,4.6vw,60px)] leading-[1.02] font-normal tracking-[-0.018em] text-balance"
            >
              Put your bonds to work.
            </h2>
            <p className="mx-auto mt-5 max-w-[56ch] text-lg text-balance text-muted-foreground">
              Borrow USDC against tokenized bonds, or lend it for a secured rate.
            </p>

            <div className="mt-[34px] flex flex-col items-center justify-center gap-[18px] sm:flex-row sm:gap-7">
              <Link
                href="/dashboard"
                className={cn(buttonVariants({ variant: "yellow", size: "lg" }), "w-full sm:w-auto")}
              >
                Open dashboard
                <ArrowRight aria-hidden="true" />
              </Link>
              <Link
                href="#proof"
                className="border-b border-border pb-0.5 text-base transition-colors hover:border-foreground"
              >
                See live proof →
              </Link>
            </div>
            <p className="mt-5 text-sm text-muted-foreground">Runs on sample data until the testnet launch.</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
