"use client";

import { useRef, useState } from "react";
import { Info } from "lucide-react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";

import { BondCard, ClaimCard, PayCard, ScanCard } from "@/components/site/fragments/step-cards";
import { mono } from "@/components/site/fragments/styles";
import { SectionHeading } from "@/components/site/section-heading";
import { cn } from "@/lib/utils";

const ease = [0.22, 1, 0.36, 1] as const;

const steps = [
  {
    name: "Bond",
    sentence: "Tunde locks 100 QUSDC behind tunde.qie. Buyers see the bond and his record before they pay.",
    card: <BondCard />,
    bond: "100.00 free",
    cash: "not paid yet",
  },
  {
    name: "Pay",
    sentence: "Ada pays 40 QUSDC. It goes straight to Tunde, and 40 of his bond locks for her order.",
    card: <PayCard />,
    bond: "40.00 locked for Ada",
    cash: "with Tunde",
  },
  {
    name: "Scan",
    sentence: "Ada checks the shoes, then the rider scans her delivery code. The order is delivered and the bond unlocks.",
    card: <ScanCard />,
    bond: "100.00 free again",
    cash: "with Tunde",
  },
  {
    name: "Claim",
    sentence: "If no code is scanned by the deadline, Ada claims her 40 back from the bond. No arguing, no judge.",
    card: <ClaimCard />,
    bond: "60.00 left",
    cash: "back with Ada",
  },
];

function AssetChips({ bond, cash }: { bond: string; cash: string }) {
  return (
    <div className="flex flex-wrap gap-2 text-sm">
      <span className="inline-flex h-8 items-center gap-2 rounded-full bg-green-soft pr-3 pl-1">
        <span className={cn(mono, "rounded-full bg-card px-2 py-0.5 text-xs text-green")}>Bond</span>
        {bond}
      </span>
      <span className="inline-flex h-8 items-center gap-2 rounded-full bg-open-soft pr-3 pl-1">
        <span className={cn(mono, "rounded-full bg-card px-2 py-0.5 text-xs text-open")}>Ada&apos;s 40.00</span>
        {cash}
      </span>
    </div>
  );
}

/** Desktop: the panel pins while the reader scrolls through the four steps. */
function ScrollStory() {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    setActive(Math.min(steps.length - 1, Math.max(0, Math.floor(p * steps.length))));
  });

  // Station centres sit at 12.5 %, 37.5 %, 62.5 %, 87.5 % of the scroll; the track fills between them.
  const fill = useTransform(scrollYProgress, [0.125, 0.875], [0, 1], { clamp: true });

  const goTo = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const travel = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + (travel * (i + 0.5)) / steps.length, behavior: "smooth" });
  };

  const step = steps[active];

  return (
    <div ref={ref} className="relative mt-14 hidden h-[280vh] md:block motion-reduce:md:hidden">
      <div className="sticky top-[112px] flex flex-col">
        {/* track */}
        <div className="relative">
          <ol className="grid grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.name} className="flex justify-center">
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-current={i === active ? "step" : undefined}
                  className="group flex flex-col items-center gap-3 rounded-md px-3 pt-1"
                >
                  <span
                    className={cn(
                      "text-[15px] transition-colors",
                      i === active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
                    )}
                  >
                    <span className={cn(mono, "mr-1.5 text-xs")}>0{i + 1}</span>
                    {s.name}
                  </span>
                  <span
                    className={cn(
                      "relative z-10 size-3.5 rounded-full border transition-all duration-300",
                      i < active && "border-foreground bg-foreground",
                      i === active && "border-foreground bg-yellow ring-4 ring-yellow/40",
                      i > active && "border-border bg-background",
                    )}
                  />
                </button>
              </li>
            ))}
          </ol>
          <div className="absolute right-[12.5%] bottom-[6px] left-[12.5%] h-0.5 rounded-full bg-border">
            <motion.div style={{ scaleX: fill }} className="h-full origin-left rounded-full bg-foreground" />
          </div>
        </div>

        {/* stage */}
        <div className="mt-10 grid h-[520px] grid-cols-12 gap-6">
          <div className="col-span-5 flex flex-col justify-center">
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease }}
              >
                <p className={cn(mono, "text-sm text-muted-foreground")}>
                  Step {active + 1} of {steps.length}
                </p>
                <h3 className="mt-3 text-[44px] leading-none tracking-[-0.02em]">{step.name}</h3>
                <p className="mt-5 max-w-[36ch] text-lg text-muted-foreground">{step.sentence}</p>
                <div className="mt-8">
                  <p className="mb-2.5 text-xs tracking-[.08em] text-muted-foreground uppercase">Where the money is</p>
                  <AssetChips bond={step.bond} cash={step.cash} />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="col-span-7 grid place-items-center rounded-2xl bg-muted p-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 16, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.98 }}
                transition={{ duration: 0.35, ease }}
                className="w-full max-w-[400px]"
              >
                {step.card}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Mobile and reduced motion: the same four steps, stacked. */
function StackedSteps() {
  return (
    <ol className="mt-12 grid gap-2 md:hidden motion-reduce:md:grid">
      {steps.map((s, i) => (
        <li key={s.name} className="grid grid-cols-[28px_minmax(0,1fr)] gap-4">
          <div className="flex flex-col items-center">
            <span
              className={cn(mono, "grid size-7 shrink-0 place-items-center rounded-full border border-border text-xs")}
            >
              {i + 1}
            </span>
            {i < steps.length - 1 && <span className="mt-2 w-px flex-1 bg-border" />}
          </div>
          <div className="pb-10">
            <h3 className="text-2xl leading-tight tracking-[-0.01em]">{s.name}</h3>
            <p className="mt-2 max-w-[48ch] text-muted-foreground">{s.sentence}</p>
            <div className="mt-4">
              <AssetChips bond={s.bond} cash={s.cash} />
            </div>
            <div className="mt-5 rounded-2xl bg-muted p-4 sm:p-6">
              <div className="mx-auto max-w-[400px]">{s.card}</div>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="scroll-mt-16 px-6 py-14 sm:py-20">
      <div className="mx-auto max-w-[1200px]">
        <SectionHeading id="how-title" eyebrow="How it works" lead="Four steps." trail="No customer service." />
        <ScrollStory />
        <StackedSteps />
        <p className="mt-2 inline-flex items-start gap-2 text-sm text-muted-foreground md:mt-10">
          <Info aria-hidden="true" strokeWidth={1.75} className="mt-0.5 size-4 shrink-0" />
          A seller can always refund early from their bond, and can only withdraw the part that isn&apos;t covering an open order.
        </p>
      </div>
    </section>
  );
}
