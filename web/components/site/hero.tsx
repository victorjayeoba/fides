"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { motion, type Variants } from "motion/react";

import { DEMO_SELLER_HREF } from "@/components/site/fragments/illustration";
import { buttonVariants } from "@/components/ui/button";
import { CHAIN } from "@/lib/chain/config";

const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

const rise: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } },
};

/** Landing hero: pill, headline, lede, calls to action, then the product screenshot passed as children. */
export function Hero({ children }: { children: React.ReactNode }) {
  return (
    <section className="px-6 pt-14 pb-16 text-center sm:pt-22 sm:pb-24">
      <motion.div variants={stagger} initial="hidden" animate="show" className="mx-auto max-w-[1260px]">
        <motion.span
          variants={rise}
          className="inline-flex h-[30px] items-center gap-2 rounded-full border border-border px-3 text-[13px]"
        >
          <span aria-hidden="true" className="size-[7px] rounded-full bg-green motion-safe:animate-live" />
          {CHAIN.id === 1990 ? "Live on QIE Mainnet" : `Running on ${CHAIN.name}`}
        </motion.span>

        <motion.h1
          variants={rise}
          className="mx-auto mt-6 text-[clamp(40px,5vw,68px)] leading-[1.02] font-normal tracking-[-0.018em] text-balance"
        >
          Sell with money behind your name.
        </motion.h1>

        <motion.p
          variants={rise}
          className="mx-auto mt-[22px] max-w-[54ch] text-[17px] leading-normal text-balance text-muted-foreground sm:text-[19px]"
        >
          Sellers lock QUSDC behind their .qie name. If your order doesn&apos;t arrive, you&apos;re paid back from the bond,
          automatically.
        </motion.p>

        <motion.div
          variants={rise}
          className="mt-[34px] flex flex-col items-center justify-center gap-[18px] sm:flex-row sm:gap-7"
        >
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "yellow", size: "lg", className: "w-full sm:w-auto" })}
          >
            Start selling
            <ArrowRight aria-hidden="true" data-icon="inline-end" />
          </Link>
          <Link
            href={DEMO_SELLER_HREF}
            className="link-slide border-b border-border pb-0.5 text-base"
          >
            See a live seller →
          </Link>
          <Link href="/judges" className="link-slide border-b border-border pb-0.5 text-base">
            Judges: try it in 60 seconds →
          </Link>
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto mt-12 max-w-[1200px] sm:mt-18"
      >
        {children}
      </motion.div>
    </section>
  );
}
