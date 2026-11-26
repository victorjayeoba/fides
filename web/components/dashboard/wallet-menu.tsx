"use client";

import Link from "next/link";
import { ArrowUpRight, Check, ChevronDown, Copy, LayoutGrid, LogOut, Package } from "lucide-react";

import { useCopy } from "@/components/dashboard/address-chip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CHAIN, explorerAddress } from "@/lib/chain/config";
import { qie, qusdc, shortAddress } from "@/lib/format";
import { useBalances } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { useWallet, walletActions } from "@/lib/wallet";

const mono = "font-mono tabular-nums";

export function WalletMenu() {
  const wallet = useWallet();
  const { balances } = useBalances();
  const { copied, copy } = useCopy();
  const address = wallet.address ?? "";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          mono,
          "inline-flex h-11 items-center gap-1.5 rounded-full border md:h-9 border-border bg-background pr-2 pl-3 text-xs transition-colors outline-none hover:border-foreground/40 data-[state=open]:border-foreground/40",
        )}
      >
        <span
          aria-hidden="true"
          className={cn("size-2 rounded-full", wallet.status === "wrong-network" ? "bg-destructive" : "bg-green")}
        />
        {shortAddress(address)}
        <ChevronDown aria-hidden="true" strokeWidth={1.75} className="size-3.5 text-muted-foreground" />
        <span className="sr-only">Open wallet menu</span>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={8} className="w-72 p-1.5">
        <DropdownMenuLabel className="px-2 pt-1.5 pb-2 font-normal">
          <span className="block text-xs text-muted-foreground">
            Connected with {wallet.active?.name ?? "your wallet"}
          </span>
          <span className={cn(mono, "mt-0.5 block text-sm break-all")}>{address}</span>
        </DropdownMenuLabel>

        <div className="mx-2 mb-2 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border text-sm">
          <div className="bg-background px-2.5 py-2">
            <span className="block text-xs text-muted-foreground">QUSDC</span>
            <span className={mono}>{balances ? qusdc(balances.qusdc6) : "—"}</span>
          </div>
          <div className="bg-background px-2.5 py-2">
            <span className="block text-xs text-muted-foreground">{CHAIN.native.symbol}</span>
            <span className={mono}>{balances ? qie(balances.qieWei) : "—"}</span>
          </div>
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            void copy(address);
          }}
        >
          {copied ? <Check strokeWidth={1.75} className="text-green" /> : <Copy strokeWidth={1.75} />}
          {copied ? "Copied" : "Copy address"}
        </DropdownMenuItem>
        {CHAIN.explorer && (
          <DropdownMenuItem asChild>
            <a href={explorerAddress(address)} target="_blank" rel="noreferrer">
              <ArrowUpRight strokeWidth={1.75} />
              View on the QIE explorer
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href="/orders">
            <Package strokeWidth={1.75} />
            My orders
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/dashboard">
            <LayoutGrid strokeWidth={1.75} />
            Seller dashboard
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem onSelect={() => walletActions.disconnect()}>
          <LogOut strokeWidth={1.75} />
          Disconnect
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
