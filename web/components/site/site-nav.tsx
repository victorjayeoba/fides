import Link from "next/link";

import { Logo } from "@/components/site/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  { href: "#how", label: "How it works" },
  { href: "#proof", label: "Proof" },
  { href: "#developers", label: "Developers" },
];

export function SiteNav() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-[1260px] items-center gap-10 px-6">
        <Link href="/" aria-label="Latera home">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden gap-7 text-sm md:flex">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="transition-colors hover:text-muted-foreground">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex gap-2.5">
          <Link href="#proof" className={cn(buttonVariants({ variant: "yellow" }), "hidden md:inline-flex")}>
            See live proof
          </Link>
          <Link href="/dashboard" className={buttonVariants()}>
            Open dashboard
          </Link>
        </div>
      </div>
    </header>
  );
}
