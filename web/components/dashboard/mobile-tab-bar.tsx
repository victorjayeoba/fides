"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";

import { isActive, navItems } from "@/components/dashboard/nav";
import { cn } from "@/lib/utils";

/** Phone navigation: Overview · Orders · Listings · Bond · Scan. */
export function MobileTabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Dashboard"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid h-16 grid-cols-5">
        {navItems.map((item) => {
          const active = isActive(pathname, item);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full flex-col items-center justify-center gap-1 text-[11px] transition-colors",
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="tab-bar-active"
                    aria-hidden="true"
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-foreground"
                  />
                )}
                <item.icon
                  aria-hidden="true"
                  strokeWidth={active ? 2 : 1.75}
                  className="size-5 transition-transform duration-[120ms] ease-out motion-safe:[a:active>&]:scale-90"
                />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
