"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { motion } from "motion/react";

import { isActive, navItems, newListingItem } from "@/components/dashboard/nav";
import { WalletMenu } from "@/components/dashboard/wallet-menu";
import { Logo } from "@/components/site/logo";
import { buttonVariants } from "@/components/ui/button";
import { CHAIN } from "@/lib/chain/config";
import { cn } from "@/lib/utils";
import { QIE_WALLET_URL, useWallet, walletActions } from "@/lib/wallet";

function NetworkPill() {
  const { status } = useWallet();

  if (status === "wrong-network") {
    return (
      <button
        type="button"
        onClick={() => void walletActions.switchNetwork()}
        className="inline-flex h-11 items-center gap-1.5 rounded-full bg-destructive/10 px-3 text-xs text-destructive transition-colors hover:bg-destructive/15 md:h-9"
      >
        <AlertTriangle aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
        <span className="hidden sm:inline">Wrong network ·</span> Switch
      </button>
    );
  }

  if (status !== "connected") return null;

  return (
    <span className="hidden h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs whitespace-nowrap text-muted-foreground sm:inline-flex">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-green" />
      {CHAIN.name}
    </span>
  );
}

/** Wallet chip, or a way to get one. Pages with their own "Connect wallet" prompt keep that exact name to themselves. */
function WalletControl() {
  const { status } = useWallet();

  if (status === "connected" || status === "wrong-network") return <WalletMenu />;

  if (status === "connecting") {
    return (
      <span className={cn(buttonVariants({ size: "sm" }), "pointer-events-none h-11 opacity-80 md:h-9")} aria-live="polite">
        <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
        <span className="hidden sm:inline">Connecting…</span>
      </span>
    );
  }

  if (status === "no-wallet") {
    return (
      <a href={QIE_WALLET_URL} target="_blank" rel="noreferrer" className={cn(buttonVariants({ size: "sm" }), "h-11 md:h-9")}>
        Get QIE Wallet
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    );
  }

  return (
    <button type="button" onClick={() => walletActions.openPicker()} className={cn(buttonVariants({ size: "sm" }), "h-11 md:h-9")}>
      Connect
    </button>
  );
}

/** Small bar under the active nav item. A shared layoutId makes it slide between items (MotionConfig honours reduced motion). */
function ActiveBar() {
  return (
    <motion.span
      layoutId="top-bar-active"
      aria-hidden="true"
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-foreground"
    />
  );
}

/** Sticky top bar. `dashboard` adds the seller console nav and the New listing button. */
export function TopBar({ dashboard }: { dashboard?: boolean }) {
  const pathname = usePathname();
  const { status } = useWallet();
  const showNav = dashboard && (status === "connected" || status === "wrong-network");

  return (
    <header className="scroll-shadow sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-14 max-w-[1320px] items-center gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="Fides home" className="inline-flex h-11 shrink-0 items-center">
          <Logo size="sm" />
        </Link>

        {showNav && (
          <nav aria-label="Dashboard" className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const active = isActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm transition-colors",
                    active ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                  {active && <ActiveBar />}
                </Link>
              );
            })}
          </nav>
        )}

        {!dashboard && (
          <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
            <Link
              href="/orders"
              aria-current={pathname === "/orders" ? "page" : undefined}
              className={cn(
                "relative inline-flex h-8 items-center rounded-md px-3 text-sm transition-colors",
                pathname === "/orders" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              My orders
              {pathname === "/orders" && <ActiveBar />}
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex h-8 items-center rounded-md px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Sell on Fides
            </Link>
          </nav>
        )}

        <div className="ml-auto flex items-center gap-2">
          {showNav && (
            <Link
              href={newListingItem.href}
              className={cn(buttonVariants({ size: "sm" }), "hidden md:inline-flex")}
            >
              <newListingItem.icon aria-hidden="true" strokeWidth={1.75} />
              {newListingItem.label}
            </Link>
          )}
          <NetworkPill />
          <WalletControl />
        </div>
      </div>
    </header>
  );
}
