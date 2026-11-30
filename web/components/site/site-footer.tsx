import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Logo } from "@/components/site/logo";
import { QiePriceTag } from "@/components/site/qie-price";
import { ADDRESSES, CHAIN, explorerAddress } from "@/lib/chain/config";

const columns = [
  {
    label: "Product",
    links: [
      { label: "How it works", href: "/#how" },
      { label: "Traction", href: "/traction" },
      { label: "Judges", href: "/judges" },
      { label: "My orders", href: "/orders" },
      { label: "Seller dashboard", href: "/dashboard" },
    ],
  },
  {
    label: "Developers",
    links: [
      { label: "Trust API", href: "/#developers" },
      { label: "Fides contract", href: explorerAddress(ADDRESSES.fides) },
    ],
  },
  {
    label: "QIE",
    links: [
      { label: "QIE ID (.qie names)", href: "https://id.qie.digital" },
      { label: "QIE Wallet", href: "https://qiewallet.me" },
      { label: "QIEDEX", href: "https://dex.qie.digital" },
      { label: "QIE explorer", href: CHAIN.explorer || "https://mainnet.qie.digital" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border px-6 py-16">
      <div className="mx-auto max-w-[1260px]">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="col-span-2 min-w-0 md:col-span-1">
            <Link href="/" aria-label="Fides home" className="inline-block">
              <Logo />
            </Link>
            <p className="mt-3 max-w-[26ch] text-sm text-muted-foreground">
              Seller bonds that pay buyers back. <i>Fides</i> is Latin for keeping your word.
            </p>
          </div>

          {columns.map((column) => (
            <nav key={column.label} aria-label={column.label} className="min-w-0">
              <p className="text-xs tracking-[.08em] text-muted-foreground uppercase">{column.label}</p>
              <ul className="mt-4 flex flex-col gap-3 text-sm">
                {column.links.map((link) => {
                  const ext = link.href.startsWith("http");
                  return (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        {...(ext ? { target: "_blank", rel: "noreferrer" } : {})}
                        className="link-slide text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {link.label}
                        {ext && (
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
          <p>© 2026 Fides · Verified on QIE Mainnet · No admin keys</p>
          <p className="flex flex-wrap gap-x-3">
            <span>Built on QIE</span>
            <QiePriceTag />
          </p>
        </div>
      </div>
    </footer>
  );
}
