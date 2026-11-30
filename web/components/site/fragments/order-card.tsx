import Image from "next/image";

import { CountdownIn } from "@/components/fides/countdown";
import { QrCode } from "@/components/fides/delivery-qr";
import { StatusBadge } from "@/components/fides/order-status";
import { cn } from "@/lib/utils";

import { order } from "./illustration";
import { fragmentCard, mono } from "./styles";

/** Ada's order page on her phone: the delivery QR she shows the rider once she has checked the shoes. */
export function OrderCard({ className }: { className?: string }) {
  return (
    <div className={cn(fragmentCard, "p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className={cn(mono, "text-xs text-muted-foreground")}>Order #{order.id}</span>
        <StatusBadge status="open" />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Image
          src={order.image}
          alt=""
          width={112}
          height={84}
          className="h-[42px] w-14 shrink-0 rounded-md object-cover"
        />
        <div className="min-w-0">
          <p className="truncate text-[15px]">{order.title}</p>
          <p className={cn(mono, "truncate text-xs text-muted-foreground")}>40.00 QUSDC · covered by bond</p>
        </div>
      </div>

      <div className="mx-auto mt-4 w-[64%] max-w-[200px]">
        <QrCode text={order.qr} label="Delivery code QR (illustration)" />
      </div>
      <p className={cn(mono, "mt-3 text-center text-[17px] tracking-[.04em]")}>{order.code}</p>

      <p className="mt-4 rounded-lg bg-muted px-3 py-2.5 text-center text-sm">
        Deliver within <CountdownIn seconds={order.leftSeconds} />
      </p>
      <p className="mt-3 text-center text-xs text-muted-foreground">Only show this once you&apos;ve checked your item.</p>
    </div>
  );
}
