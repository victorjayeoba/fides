"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";

import { setupState, useDashboard } from "@/components/dashboard/seller-context";
import { useTx } from "@/components/dashboard/tx-dialog";
import { Skeleton, field, mono, panel } from "@/components/dashboard/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { CHAIN } from "@/lib/chain/config";
import { actions } from "@/lib/chain/write";
import { qie, qusdc, shortAddress } from "@/lib/format";
import type { SellerProfile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useWallet, walletActions } from "@/lib/wallet";

const ext = "inline-flex min-h-9 items-center gap-1 text-sm underline-offset-2 hover:underline";

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={ext}>
      {children}
      <ArrowUpRight aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

type Row = { title: string; done: boolean; detail?: React.ReactNode; action?: React.ReactNode };

/** Wallet, network, fees, .qie name, QUSDC, bond, first listing: each row says what to do next. */
export function SetupChecklist() {
  const wallet = useWallet();
  const { seller, listings, balances, address } = useDashboard();
  if (!seller || !listings)
    return (
      <div className="grid gap-2" aria-busy="true" aria-label="Loading setup">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <Skeleton key={i} className="h-16 rounded-xl" />
        ))}
      </div>
    );

  const s = setupState(seller, listings, balances);
  const onQie = wallet.status === "connected";
  const rows: Row[] = [
    { title: "Wallet connected", done: true, detail: <span className={mono}>{shortAddress(address)}</span> },
    {
      title: `On ${CHAIN.name}`,
      done: onQie,
      action: onQie ? undefined : (
        <button type="button" onClick={() => void walletActions.switchNetwork()} className={cn(buttonVariants(), "h-10")}>
          Switch network
        </button>
      ),
    },
    {
      title: `At least 0.01 ${CHAIN.native.symbol} for network fees`,
      done: s.fees,
      detail: balances ? (
        <>
          You have <span className={mono}>{qie(balances.qieWei)}</span> {CHAIN.native.symbol}. One order costs the
          buyer about 0.0002.
        </>
      ) : (
        "Checking your wallet…"
      ),
    },
    {
      title: "A free QIE ID (.qie name)",
      done: s.name,
      detail: s.name ? seller.name : "Buyers trust a name more than an address, and your record follows it.",
      action: s.name ? undefined : <Ext href="https://id.qie.digital">Get your QIE ID</Ext>,
    },
    {
      title: "QUSDC for your bond",
      done: s.qusdc,
      detail: balances ? (
        <>
          <span className={mono}>{qusdc(balances.qusdc6)}</span> QUSDC in this wallet.
        </>
      ) : undefined,
      action: s.qusdc ? undefined : <Ext href="https://dex.qie.digital">Get QUSDC on QIEDEX</Ext>,
    },
    {
      title: "Bond deposited",
      done: s.bonded,
      detail: s.bonded ? (
        <>
          <span className={mono}>{qusdc(seller.bond6)}</span> QUSDC bonded.
        </>
      ) : (
        "Start small: 10 to 20 QUSDC covers your first orders."
      ),
      action: s.bonded ? undefined : (
        <Link href="/dashboard/bond" className={cn(buttonVariants(), "h-10")}>
          Deposit
        </Link>
      ),
    },
    {
      title: "First listing",
      done: s.listed,
      detail: s.listed ? `${listings.length} ${listings.length === 1 ? "listing" : "listings"}.` : undefined,
      action: s.listed ? undefined : (
        <Link href="/dashboard/listings?new=1" className={cn(buttonVariants(), "h-10")}>
          New listing
        </Link>
      ),
    },
  ];

  return (
    <ol className="divide-y divide-border rounded-2xl border border-border">
      {rows.map((row, i) => (
        <li key={row.title} className="flex flex-wrap items-start gap-x-4 gap-y-3 px-4 py-4 sm:flex-nowrap sm:px-5">
          <span
            className={cn(
              "grid size-7 shrink-0 place-items-center rounded-full border",
              row.done ? "border-green bg-green text-white" : "border-foreground text-foreground",
            )}
          >
            {row.done ? (
              <Check aria-hidden="true" strokeWidth={2.5} className="size-4" />
            ) : (
              <span className="font-mono text-xs">{i + 1}</span>
            )}
          </span>
          <div className="min-w-0 flex-1 basis-[calc(100%-2.75rem)] sm:basis-auto">
            <p>
              {row.title}
              <span className="sr-only">{row.done ? " (done)" : " (not done)"}</span>
            </p>
            {row.detail && <div className="mt-0.5 text-sm text-muted-foreground">{row.detail}</div>}
          </div>
          {row.action && <div className="ml-11 shrink-0 sm:ml-0 sm:self-center">{row.action}</div>}
        </li>
      ))}
    </ol>
  );
}

const MAX_PROFILE = 500;

/** About, city, WhatsApp and Instagram, saved on-chain as one JSON string with setProfile. */
export function ProfileForm() {
  const { seller, reload } = useDashboard();
  const tx = useTx();
  const [draft, setDraft] = useState<SellerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!seller) return <Skeleton className="h-80 rounded-2xl" />;

  const p = draft ?? seller.profile;
  const set = (key: keyof SellerProfile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setDraft({ ...p, [key]: e.target.value });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const clean = Object.fromEntries(
      (["about", "city", "whatsapp", "instagram"] as const).flatMap((k) => (p[k]?.trim() ? [[k, p[k]!.trim()]] : [])),
    );
    const json = JSON.stringify(clean);
    if (new TextEncoder().encode(json).length > MAX_PROFILE)
      return setError("That's too long to store. Shorten the description a little.");
    setError(null);
    tx.start({
      title: "Save shop profile",
      summary: ["Shown on your seller page", "Stored on QIE, so anyone can read it"],
      run: () => actions.setProfile(json),
      onDone: () => {
        setDraft(null);
        reload();
      },
    });
  };

  return (
    <form onSubmit={submit} noValidate className={cn(panel, "grid gap-4 p-4 sm:p-5")}>
      <div>
        <h2 className="text-lg tracking-[-0.01em]">Shop profile</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Public on your seller page. Don&apos;t put a home address here.
        </p>
      </div>
      <label className="grid gap-1 text-sm">
        About your shop
        <textarea
          value={p.about ?? ""}
          onChange={set("about")}
          rows={3}
          maxLength={280}
          className={cn(field, "h-auto py-2.5")}
          placeholder="Sneakers, sizes 38–46. Pickup or rider delivery."
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="grid gap-1 text-sm">
          City
          <input value={p.city ?? ""} onChange={set("city")} maxLength={40} className={field} placeholder="Lagos" />
        </label>
        <label className="grid gap-1 text-sm">
          WhatsApp number
          <input
            value={p.whatsapp ?? ""}
            onChange={set("whatsapp")}
            inputMode="tel"
            maxLength={20}
            className={field}
            placeholder="+234 801 234 5678"
          />
        </label>
        <label className="grid gap-1 text-sm">
          Instagram
          <input value={p.instagram ?? ""} onChange={set("instagram")} maxLength={40} className={field} placeholder="@tunde.kicks" />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" className="h-11 justify-self-start" disabled={!draft}>
        Save profile
      </Button>
      {tx.dialog}
    </form>
  );
}
