"use client";

import { usePathname } from "next/navigation";

import { LiveErrorBanner, SetupBanner, WrongNetworkBanner } from "@/components/dashboard/banners";
import { MobileTabBar } from "@/components/dashboard/mobile-tab-bar";
import { SellerProvider } from "@/components/dashboard/seller-context";
import { ConnectPanel, NoWalletPanel } from "@/components/dashboard/state-panels";
import { TopBar } from "@/components/dashboard/top-bar";
import { useWallet } from "@/lib/wallet";

/** Wraps every dashboard page and decides what to show before page content. */
export function DashboardShell({ children }: { children: React.ReactNode }) {
  const wallet = useWallet();
  const pathname = usePathname();
  const inside = (wallet.status === "connected" || wallet.status === "wrong-network") && wallet.address;

  return (
    <div className="min-h-screen bg-background">
      <TopBar dashboard />

      {wallet.status === "no-wallet" && <NoWalletPanel />}
      {(wallet.status === "disconnected" || wallet.status === "connecting") && (
        <ConnectPanel connecting={wallet.status === "connecting"} />
      )}

      {inside && (
        <SellerProvider address={wallet.address!}>
          {wallet.status === "wrong-network" && <WrongNetworkBanner />}
          <LiveErrorBanner />
          {wallet.status === "connected" && !pathname.startsWith("/dashboard/setup") && <SetupBanner />}
          <main className="mx-auto max-w-[1320px] px-4 pt-8 pb-28 sm:px-6 md:pb-16">{children}</main>
          <MobileTabBar />
        </SellerProvider>
      )}
    </div>
  );
}
