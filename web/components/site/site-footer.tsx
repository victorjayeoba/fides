import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Logo } from "@/components/site/logo";

const columns = [
  {
    label: "Product",
    links: [
      { label: "How it works", href: "#how" },
      { label: "Proof", href: "#proof" },
      { label: "Dashboard", href: "/dashboard" },
    ],
  },
  {
    label: "Developers",
    links: [{ label: "API", href: "#developers" }],
  },
  {
    label: "Hedera",
    links: [
      {
        label: "Asset Tokenization Studio",
        href: "https://docs.hedera.com/hedera/open-source-solutions/asset-tokenization-studio-ats",
      },
      {
        label: "Schedule Service",
        href: "https://docs.hedera.com/evm/hedera-services/system-contracts/schedule-service",
      },
      { label: "hedera.com", href: "https://hedera.com" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border px-6 py-16">
      <div className="mx-auto max-w-[1260px]">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="col-span-2 min-w-0 md:col-span-1">
            <Link href="/" aria-label="Latera home" className="inline-block">
              <Logo />
            </Link>
            <p className="mt-3 max-w-[24ch] text-sm text-muted-foreground">Repo collateral that settles itself.</p>
          </div>

          {columns.map((column) => (
            <nav key={column.label} aria-label={column.label} className="min-w-0">
              <p className="text-xs tracking-[.08em] text-muted-foreground uppercase">{column.label}</p>
              <ul className="mt-4 flex flex-col gap-3 text-sm">
                {column.links.map((link) => {
                  const external = link.href.startsWith("http");
                  return (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
                        className="text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {link.label}
                        {external && (
                          <>
                            <ArrowUpRight
                              aria-hidden="true"
                              strokeWidth={1.75}
                              className="ml-1 inline size-3 align-[-1px]"
                            />
                            <span className="sr-only">(opens in a new tab)</span>
                          </>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-border pt-6 text-xs text-muted-foreground">
          <p>© 2026 Latera · Testnet demo. Not an offer of securities.</p>
          <p>Built on Hedera</p>
        </div>
      </div>
    </footer>
  );
}
