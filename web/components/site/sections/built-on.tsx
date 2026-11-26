import { ArrowUpRight } from "lucide-react";

import { Reveal } from "@/components/site/reveal";
import { cn } from "@/lib/utils";

// Text wordmarks, not copied logos. Only the QIE products Fides really uses.
const stack = [
  { name: "QIE Mainnet", role: "Network", href: "https://mainnet.qie.digital" },
  { name: "QIE ID", role: ".qie names", href: "https://id.qie.digital" },
  { name: "QUSDC", role: "Bonds & payments", href: "https://dex.qie.digital" },
  { name: "QIE Wallet", role: "Connect & sign", href: "https://qiewallet.me" },
  { name: "QIEDEX", role: "Get QUSDC", href: "https://dex.qie.digital" },
];

export function BuiltOn() {
  return (
    <section aria-labelledby="built-on-title" className="px-6">
      <Reveal className="mx-auto max-w-[1200px]">
        <h2 id="built-on-title" className="text-center text-xs tracking-[.08em] text-muted-foreground uppercase">
          Built on QIE
        </h2>

        <ul className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-5">
          {stack.map((item, i) => (
            <li key={item.name} className={cn("bg-background", i === stack.length - 1 && "col-span-2 md:col-span-1")}>
              <a
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className="group flex h-full flex-col items-center justify-center gap-1.5 px-4 py-7 text-center transition-colors hover:bg-muted"
              >
                <span className="relative text-lg leading-tight tracking-[-0.01em] text-balance text-muted-foreground transition-colors group-hover:text-foreground">
                  {item.name}
                  <ArrowUpRight
                    aria-hidden="true"
                    strokeWidth={1.75}
                    className="absolute top-1/2 -right-5 size-3.5 -translate-x-1 -translate-y-1/2 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
                  />
                </span>
                <span className="font-mono text-[11px] tracking-[.06em] text-muted-foreground/80 uppercase">
                  {item.role}
                </span>
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
