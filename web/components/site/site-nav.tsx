import Link from "next/link";

import { DEMO_SELLER_HREF } from "@/components/site/fragments/illustration";
import { Logo } from "@/components/site/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  { href: "/#how", label: "How it works" },
  { href: "/#developers", label: "Developers" },
  { href: "/traction", label: "Traction" },
  { href: "/judges", label: "Judges" },
  { href: "/orders", label: "My orders" },
];

export function SiteNav() {
  return (
    <header className="scroll-shadow sticky top-0 z-50 border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-[1260px] items-center gap-10 px-6">
        <Link href="/" aria-label="Fides home" className="inline-flex h-11 items-center">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden gap-7 text-sm md:flex">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="link-slide transition-colors hover:text-muted-foreground">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex gap-2.5">
          <Link href={DEMO_SELLER_HREF} className={cn(buttonVariants({ variant: "yellow" }), "hidden md:inline-flex")}>
            See a live seller
          </Link>
          <Link href="/dashboard" className={cn(buttonVariants(), "h-11 md:h-10")}>
            Start selling
          </Link>
        </div>
      </div>
    </header>
  );
}
