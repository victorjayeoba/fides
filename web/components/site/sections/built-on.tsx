import { ArrowUpRight } from "lucide-react";

import { Reveal } from "@/components/site/reveal";
import { cn } from "@/lib/utils";

// Text wordmarks, not copied logos (docs/LANDING.md §2.4).
const stack = [
  { name: "Hedera", role: "Network", href: "https://hedera.com" },
  {
    name: "Asset Tokenization Studio",
    role: "Bonds & compliance",
    href: "https://hedera.com/product/asset-tokenization-studio/",
  },
  {
    name: "Schedule Service",
    role: "Automatic repayment",
    href: "https://docs.hedera.com/evm/hedera-services/system-contracts/schedule-service",
  },
  { name: "USDC", role: "Cash leg", href: "https://www.circle.com/usdc" },
  { name: "HashScan", role: "Public proof", href: "https://hashscan.io/testnet" },
];

export function BuiltOn() {
  return (
    <section aria-labelledby="built-on-title" className="px-6">
      <Reveal className="mx-auto max-w-[1200px]">
        <h2 id="built-on-title" className="text-center text-xs tracking-[.08em] text-muted-foreground uppercase">
          Built on Hedera infrastructure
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
