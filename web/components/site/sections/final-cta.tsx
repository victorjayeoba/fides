import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { DEMO_SELLER_HREF } from "@/components/site/fragments/illustration";
import { LogoMark } from "@/components/site/logo";
import { Reveal } from "@/components/site/reveal";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function FinalCta() {
  return (
    <section aria-labelledby="final-cta-title" className="px-6 py-14 sm:py-20">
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
              Put money behind your name.
            </h2>
            <p className="mx-auto mt-5 max-w-[56ch] text-lg text-balance text-muted-foreground">
              Lock a small QUSDC bond, list what you sell, and share one link in your bio.
            </p>

            <div className="mt-[34px] flex flex-col items-center justify-center gap-[18px] sm:flex-row sm:gap-7">
              <Link
                href="/dashboard"
                className={cn(buttonVariants({ variant: "yellow", size: "lg" }), "w-full sm:w-auto")}
              >
                Start selling
                <ArrowRight aria-hidden="true" />
              </Link>
              <Link
                href={DEMO_SELLER_HREF}
                className="border-b border-border pb-0.5 text-base transition-colors hover:border-foreground"
              >
                See a live seller →
              </Link>
            </div>
            <p className="mt-5 text-sm text-muted-foreground">Needs a wallet with a little QIE for network fees.</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
