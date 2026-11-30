import Image from "next/image";
import { ArrowRight, Check, Lock, ScanLine, Undo2 } from "lucide-react";

import { cn } from "@/lib/utils";

import { order, tunde } from "./illustration";
import { fragmentCard, mono } from "./styles";

function Row({ amount, to, muted }: { amount: string; to: string; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5">
      <span className={cn(mono, muted && "text-muted-foreground")}>
        {amount} <span className="text-xs text-muted-foreground">QUSDC</span>
      </span>
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        <ArrowRight aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
        {to}
      </span>
    </div>
  );
}

/** The order's product: photo and title. */
function Item() {
  return (
    <div className="mt-3 flex items-center gap-3 rounded-lg bg-muted p-2 pr-3">
      <Image src={order.image} alt="" width={112} height={84} className="h-[42px] w-14 shrink-0 rounded-md object-cover" />
      <span className="min-w-0 truncate text-sm">{order.title}</span>
    </div>
  );
}

/** 1 · Tunde locks a bond behind his name. */
export function BondCard({ className }: { className?: string }) {
  return (
    <div className={cn(fragmentCard, "p-5", className)}>
      <div className="flex items-center justify-between">
        <span className="text-[15px]">Deposit bond</span>
        <span className={cn(mono, "text-xs text-muted-foreground")}>{tunde.name}</span>
      </div>
      <p className={cn(mono, "mt-4 text-[30px] leading-none tracking-[-0.02em]")}>
        100.00 <span className="text-sm tracking-normal text-muted-foreground">QUSDC</span>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border text-sm">
        <div className="bg-card px-3 py-2.5">
          <p className="text-xs text-muted-foreground">Held by</p>
          <p className="mt-0.5">Fides contract</p>
        </div>
        <div className="bg-card px-3 py-2.5">
          <p className="text-xs text-muted-foreground">Withdraw</p>
          <p className="mt-0.5">any free part</p>
        </div>
      </div>
      <div className="mt-4 flex h-10 items-center justify-center rounded-md bg-primary text-sm text-primary-foreground">
        Deposit
      </div>
    </div>
  );
}

/** 2 · Ada pays: the money goes to Tunde, and the same amount of his bond locks for her. */
export function PayCard({ className }: { className?: string }) {
  return (
    <div className={cn(fragmentCard, "p-5", className)}>
      <div className="flex items-center justify-between">
        <span className="text-[15px]">Pay 40.00 QUSDC</span>
        <span className={cn(mono, "text-xs text-muted-foreground")}>Order #{order.id}</span>
      </div>
      <Item />
      <div className="mt-3 divide-y divide-border rounded-lg border border-border text-sm">
        <Row amount="39.60" to="Tunde, now" />
        <Row amount="0.40" to="Fides fee" muted />
      </div>
      <p className="mt-3 flex items-center gap-2 rounded-lg bg-green-soft px-3 py-2.5 text-sm">
        <Lock aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0 text-green" />
        <span>
          <span className={mono}>40.00</span> of Tunde&apos;s bond locked for Ada
        </span>
      </p>
    </div>
  );
}

/** 3 · The rider scans Ada's code once she has checked the shoes. */
export function ScanCard({ className }: { className?: string }) {
  return (
    <div className={cn(fragmentCard, "p-5", className)}>
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted">
          <ScanLine aria-hidden="true" strokeWidth={1.75} className="size-4" />
        </span>
        <div className="text-sm">
          <p>Rider scans the code</p>
          <p className={cn(mono, "text-xs text-muted-foreground")}>{order.code}</p>
        </div>
      </div>
      <div className="mt-4 border-t border-border pt-4">
        <p className="inline-flex items-center gap-1.5 text-sm text-green">
          <Check aria-hidden="true" strokeWidth={2.25} className="size-4" />
          Delivered
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          <span className={cn(mono, "text-foreground")}>40.00 QUSDC</span> of bond unlocked. Tunde&apos;s record:{" "}
          <span className={mono}>49</span> delivered.
        </p>
      </div>
    </div>
  );
}

/** 4 · No code by the deadline: Ada claims her money back from the bond. */
export function ClaimCard({ className }: { className?: string }) {
  return (
    <div className={cn(fragmentCard, "p-5", className)}>
      <div className="flex items-center justify-between">
        <span className="text-[15px]">Deadline passed</span>
        <span className="inline-flex h-6 items-center rounded-full bg-yellow/40 px-2.5 text-xs">Claimable</span>
      </div>
      <Item />
      <p className="mt-2 text-sm text-muted-foreground">No delivery code was scanned for order #{order.id}.</p>
      <div className="mt-4 divide-y divide-border rounded-lg border border-border text-sm">
        <Row amount="40.00" to="Ada, from the bond" />
      </div>
      <div className="mt-4 flex h-10 items-center justify-center gap-2 rounded-md bg-primary text-sm text-primary-foreground">
        <Undo2 aria-hidden="true" strokeWidth={1.75} className="size-4" />
        Claim 40.00 QUSDC
      </div>
    </div>
  );
}
