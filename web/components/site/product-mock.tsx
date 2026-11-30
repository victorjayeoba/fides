import Image from "next/image";
import { ShieldCheck } from "lucide-react";

import { TrustCard } from "@/components/fides/trust-card";
import { OrderCard } from "@/components/site/fragments/order-card";
import { listings, tunde } from "@/components/site/fragments/illustration";
import { Logo } from "@/components/site/logo";
import { SITE_HOST, duration, qusdc, shortAddress } from "@/lib/format";
import { cn } from "@/lib/utils";

const mono = "font-mono tabular-nums";

/** Landing product shot: Tunde's seller page, and Ada's order with its delivery QR. Captioned "Illustration". */
export function ProductMock() {
  return (
    <figure>
      <div
        role="img"
        aria-label="Illustration of a Fides seller page for tunde.qie showing 100 QUSDC bonded, 48 delivered and 0 claims, next to a buyer's order with its delivery QR code"
        className="overflow-hidden rounded-xl border border-border bg-card text-left shadow-[0_1px_2px_rgba(12,10,8,.04),0_24px_60px_-24px_rgba(12,10,8,.14)] transition-[translate,box-shadow] duration-300 ease-out hover:shadow-[0_2px_4px_rgba(12,10,8,.05),0_36px_80px_-28px_rgba(12,10,8,.22)] motion-safe:hover:-translate-y-1"
      >
        {/* browser chrome */}
        <div aria-hidden="true" className="flex h-[38px] items-center gap-3.5 border-b border-border bg-muted px-3.5">
          <span className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <i key={i} className="block size-2.5 rounded-full bg-[#DDDCD7]" />
            ))}
          </span>
          <span className="mx-auto h-[22px] w-full max-w-[340px] truncate rounded-[5px] border border-border bg-card px-2 text-center font-mono text-[11.5px] leading-[20px] text-muted-foreground">
            {SITE_HOST}/s/{tunde.name}
          </span>
          <span className="w-[42px]" />
        </div>

        <div aria-hidden="true" inert className="text-[13px]">
          <div className="flex h-[50px] items-center gap-7 border-b border-border px-5">
            <Logo size="sm" />
            <span className="ml-auto inline-flex h-7 items-center gap-1.5 rounded-full border border-border px-2.5 text-xs whitespace-nowrap text-muted-foreground">
              <span className="size-1.5 rounded-full bg-green" />
              QIE Mainnet
            </span>
          </div>

          <div className="grid gap-6 px-5 pt-[22px] pb-[26px] lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="grid min-w-0 content-start gap-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h2 className="text-[26px] leading-tight tracking-[-0.02em]">{tunde.name}</h2>
                <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-green-soft px-2.5 text-xs text-green">
                  <ShieldCheck strokeWidth={1.75} className="size-3.5" />
                  Bonded on QIE
                </span>
                <span className={cn(mono, "text-xs text-muted-foreground")}>{shortAddress(tunde.address)}</span>
              </div>
              <p className="-mt-2 text-muted-foreground">{tunde.about}</p>

              <TrustCard seller={tunde} />

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {listings.map((l, i) => (
                  <div key={l.id} className={cn("rounded-xl border border-border p-3", i === 2 && "hidden sm:block")}>
                    <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted">
                      <Image
                        src={l.image}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 220px, (min-width: 640px) 30vw, 45vw"
                        className="object-cover"
                        priority={i === 0}
                      />
                    </div>
                    <p className="mt-2 truncate">{l.title}</p>
                    <p className={mono}>
                      {qusdc(l.price6)} <span className="text-xs text-muted-foreground">QUSDC</span>
                    </p>
                    <p className="text-xs text-muted-foreground">Delivered within {duration(l.window)}</p>
                    <div className="mt-2 flex h-8 items-center justify-center rounded-md bg-yellow text-xs">Buy</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="hidden content-start rounded-2xl bg-muted p-5 lg:grid">
              <p className="mb-3 text-[11px] tracking-[.07em] text-muted-foreground uppercase">Ada&apos;s order page</p>
              <OrderCard className="min-w-0" />
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-center">
        <span className="rounded-full border border-dashed border-border px-2 py-[5px] text-[10px] leading-none tracking-[.06em] text-muted-foreground uppercase">
          Illustration
        </span>
      </figcaption>
    </figure>
  );
}
