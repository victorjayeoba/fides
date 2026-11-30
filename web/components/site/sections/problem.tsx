"use client";

import { AlertTriangle, Ban, Check, CheckCheck, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { motion, type Variants } from "motion/react";

import { order, tunde } from "@/components/site/fragments/illustration";
import { fragmentCard } from "@/components/site/fragments/styles";
import { SectionHeading } from "@/components/site/section-heading";
import { cn } from "@/lib/utils";

const ease = [0.22, 1, 0.36, 1] as const;
const paper =
  "rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(12,10,8,.05),0_10px_24px_-14px_rgba(12,10,8,.18)]";
const mono = "font-mono tabular-nums";

const collage: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } },
};

/** Each scrap drifts in from its own direction and settles, slightly off-square. */
const drift = (x: number, y: number, rotate: number): Variants => ({
  hidden: { opacity: 0, x, y, rotate },
  show: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { duration: 0.6, ease } },
});

function Panel({
  label,
  live,
  caption,
  children,
}: {
  label: string;
  live?: boolean;
  caption: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col rounded-2xl bg-muted p-6 sm:p-8">
      <p className="inline-flex items-center gap-2 text-xs tracking-[.08em] text-muted-foreground uppercase">
        {live && <span aria-hidden="true" className="size-1.5 rounded-full bg-green" />}
        {label}
      </p>
      <div className="mt-6 flex-1">{children}</div>
      <p className="mt-6 max-w-[40ch] text-sm text-muted-foreground">{caption}</p>
    </div>
  );
}

function Bubble({ me, time, children }: { me?: boolean; time: string; children: React.ReactNode }) {
  return (
    <div className={cn("max-w-[88%] px-3.5 py-2.5", paper, me ? "ml-auto rounded-br-md" : "rounded-bl-md")}>
      <p>{children}</p>
      <p className={cn(mono, "mt-1 flex items-center justify-end gap-1 text-[11px] text-muted-foreground")}>
        {time}
        {me && <CheckCheck strokeWidth={1.75} className="size-3.5" />}
      </p>
    </div>
  );
}

function CoveredCard() {
  return (
    <div className={cn(fragmentCard, "p-5")}>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-green-soft px-2.5 text-xs text-green">
          <ShieldCheck aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
          Covered
        </span>
        <span className={cn(mono, "text-xs text-muted-foreground")}>Order #{order.id}</span>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <Image
          src={order.image}
          alt=""
          width={128}
          height={96}
          className="h-12 w-16 shrink-0 rounded-md object-cover"
        />
        <p className="min-w-0 text-[15px]">{order.title}</p>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        <span className={cn(mono, "text-foreground")}>40.00 QUSDC</span> of {tunde.name}&apos;s bond is locked for you
        until it&apos;s delivered.
      </p>
      <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-border bg-border text-sm">
        {[
          ["Bonded", "100.00"],
          ["Delivered", "48"],
          ["Claims", "0"],
        ].map(([k, v]) => (
          <div key={k} className="bg-card px-3 py-2.5">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className={cn(mono, "mt-0.5")}>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 inline-flex items-start gap-1.5 text-sm text-green">
        <Check aria-hidden="true" strokeWidth={2.25} className="mt-0.5 size-4 shrink-0" />
        Not delivered in time? You claim it back from the bond.
      </p>
    </div>
  );
}

export function Problem() {
  return (
    <section aria-labelledby="problem-title" className="px-6 py-14 sm:py-20">
      <div className="mx-auto max-w-[1200px]">
        <SectionHeading
          id="problem-title"
          eyebrow="The problem"
          lead="“What I ordered vs what I got.”"
          trail="It's a joke because it keeps happening."
          body="Buyers pay blind, vendors vanish, and honest sellers have no way to prove they're honest."
        />

        <div className="mt-12 grid gap-4 md:grid-cols-2">
          <Panel label="Buying from a DM today" caption="You pay first and hope. If the vendor disappears, so does your money.">
            <motion.div
              aria-hidden="true"
              variants={collage}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.3 }}
              className="grid gap-3 text-[13px]"
            >
              <motion.div variants={drift(-20, -10, -3)} className="grid gap-2">
                <div className={cn(paper, "w-[150px] overflow-hidden rounded-bl-md p-1")}>
                  <Image
                    src="/products/sneakers-canvas.jpg"
                    alt=""
                    width={300}
                    height={225}
                    className="aspect-[4/3] w-full rounded-xl object-cover"
                  />
                </div>
                <Bubble time="14:52">Last pair in your size. Send to this account and I ship today</Bubble>
              </motion.div>
              <motion.div variants={drift(24, -6, 3)}>
                <Bubble me time="14:58">
                  Sent <span className={mono}>40.00</span>. Please confirm
                </Bubble>
              </motion.div>
              <motion.div variants={drift(20, 12, 2)}>
                <Bubble me time="Day 9">Hello?? Where is my order</Bubble>
              </motion.div>
              <motion.div
                variants={drift(-16, 18, -2)}
                className={cn(paper, "flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-muted-foreground")}
              >
                <Ban strokeWidth={1.75} className="size-4 shrink-0" />
                This account is no longer available
              </motion.div>
              <motion.div variants={drift(0, 22, 0)} className="flex gap-2">
                <span className={cn(paper, mono, "rounded-full px-3 py-1.5 text-xs")}>No receipt</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-3 py-1.5 text-xs text-destructive">
                  <AlertTriangle strokeWidth={1.75} className="size-3.5" />
                  No way back
                </span>
              </motion.div>
            </motion.div>
          </Panel>

          <Panel
            label="Buying on Fides"
            live
            caption="The seller's bond and record are on view before you pay, and the bond pays you back if the order never comes."
          >
            <div className="grid h-full place-items-center">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.6, delay: 0.45, ease }}
                className="w-full max-w-[380px]"
              >
                <CoveredCard />
              </motion.div>
            </div>
          </Panel>
        </div>
        <p className="mt-5 text-xs text-muted-foreground">Illustration: names and figures are an example.</p>
      </div>
    </section>
  );
}
