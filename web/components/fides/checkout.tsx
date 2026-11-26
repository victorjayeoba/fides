"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, Loader2 } from "lucide-react";

import { useTx } from "@/components/dashboard/tx-dialog";
import { mono } from "@/components/dashboard/ui";
import { buttonVariants } from "@/components/ui/button";
import { CHAIN } from "@/lib/chain/config";
import { actions, ensureAllowance, signCodeMessage } from "@/lib/chain/write";
import { deriveCode, hashCode, newSalt } from "@/lib/code";
import { duration, qie, qusdc, qusdcText } from "@/lib/format";
import type { Hex, ListingView } from "@/lib/types";
import { useBalances } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { QIE_WALLET_URL, useWallet, walletActions } from "@/lib/wallet";

/** About five orders' worth of gas at QIE's 1.125 gwei. */
const MIN_FEE_WEI = 10n ** 15n;
const QIEDEX = "https://dex.qie.digital";

/** Where checkout saves the delivery code, as a backup to re-signing (BUILD-PLAN §6). */
export const codeKey = (salt: string) => `fides.code.${CHAIN.id}.${salt.toLowerCase()}`;

const ext = "inline-flex items-center gap-1 text-sm text-foreground underline-offset-2 hover:underline";

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={ext}>
      {children}
      <ArrowUpRight aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

type Row = { title: string; done: boolean; detail?: React.ReactNode; action?: React.ReactNode };

/** Checkout step list: connect → network → fees → QUSDC → approve → delivery code → pay. */
export function Checkout({ listing, sellerName }: { listing: ListingView; sellerName: string }) {
  const router = useRouter();
  const wallet = useWallet();
  const { balances, reload } = useBalances();
  const tx = useTx();
  const [code, setCode] = useState<{ salt: Hex; codeHash: Hex } | null>(null);
  const [signing, setSigning] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);

  const price = BigInt(listing.price6);
  const inWallet = wallet.status === "connected" || wallet.status === "wrong-network";
  const onQie = wallet.status === "connected";
  const own = !!wallet.address && wallet.address.toLowerCase() === listing.seller.toLowerCase();
  const fees = !!balances && BigInt(balances.qieWei) >= MIN_FEE_WEI;
  const funds = !!balances && BigInt(balances.qusdc6) >= price;
  const approved = !!balances && BigInt(balances.allowance6) >= price;
  const checking = onQie && !balances;

  const createCode = async () => {
    setSigning(true);
    setSignError(null);
    try {
      const salt = newSalt();
      const c = deriveCode(await signCodeMessage(salt));
      try {
        window.localStorage.setItem(codeKey(salt), c);
      } catch {
        // storage blocked: the code can still be re-made by signing again on the order page
      }
      setCode({ salt, codeHash: hashCode(c) });
    } catch (error) {
      const e = error as { rejected?: boolean; message?: string };
      setSignError(
        e.rejected
          ? "You cancelled the signature. Nothing was sent."
          : (e.message ?? "Your wallet couldn't sign the delivery code. Try again."),
      );
    } finally {
      setSigning(false);
    }
  };

  const approve = () =>
    tx.start({
      title: "Approve QUSDC",
      summary: [`Lets Fides take exactly ${qusdcText(price)} when you pay`, "Nothing moves yet"],
      run: async () =>
        (await ensureAllowance(price)) ?? { ok: true, hash: "0x" as Hex, changes: ["Already approved"] },
      onDone: reload,
    });

  const pay = () => {
    if (!code) return;
    tx.start({
      title: `Pay ${qusdcText(price)}`,
      summary: [
        `${qusdcText(price)} goes to ${sellerName} now`,
        `${qusdcText(price)} of their bond is locked for you`,
        `Delivered within ${duration(listing.deliveryWindow)}, or you claim it back`,
      ],
      run: () =>
        actions.placeOrder({
          listingId: listing.id,
          price6: price,
          deliveryWindow: listing.deliveryWindow,
          salt: code.salt,
          codeHash: code.codeHash,
        }),
      onDone: (r) => router.push(r.orderId ? `/o/${r.orderId}` : "/orders"),
    });
  };

  const rows: Row[] = [
    {
      title: "Wallet connected",
      done: inWallet,
      detail: inWallet ? undefined : "You pay from your own wallet. Fides never holds your money.",
      action: inWallet ? undefined : wallet.status === "no-wallet" ? (
        <a href={QIE_WALLET_URL} target="_blank" rel="noreferrer" className={cn(buttonVariants(), "h-11")}>
          Get QIE Wallet
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ) : wallet.status === "connecting" ? (
        <span className={cn(buttonVariants(), "pointer-events-none h-11 opacity-80")}>
          <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
          Waiting…
        </span>
      ) : (
        <button type="button" onClick={() => walletActions.openPicker()} className={cn(buttonVariants(), "h-11")}>
          Connect wallet
        </button>
      ),
    },
    {
      title: `On ${CHAIN.name}`,
      done: onQie,
      action:
        wallet.status === "wrong-network" ? (
          <button
            type="button"
            onClick={() => void walletActions.switchNetwork()}
            className={cn(buttonVariants(), "h-11")}
          >
            Switch network
          </button>
        ) : undefined,
    },
    {
      title: `${CHAIN.native.symbol} for network fees`,
      done: fees,
      detail: !onQie ? undefined : checking ? (
        "Checking your wallet…"
      ) : fees ? (
        <span className={mono}>{qie(balances!.qieWei)}</span>
      ) : (
        <>
          You need about <span className={mono}>0.001</span> {CHAIN.native.symbol} for fees. You have{" "}
          <span className={mono}>{qie(balances!.qieWei)}</span>.
        </>
      ),
    },
    {
      title: `${qusdcText(price)} in your wallet`,
      done: funds,
      detail: !onQie ? undefined : checking ? (
        "Checking your wallet…"
      ) : funds ? undefined : (
        <>
          You have <span className={mono}>{qusdc(balances!.qusdc6)}</span> QUSDC.
        </>
      ),
      action:
        onQie && balances && !funds ? <ExtLink href={QIEDEX}>Get QUSDC on QIEDEX</ExtLink> : undefined,
    },
    {
      title: "Approve QUSDC",
      done: approved,
      detail: approved ? undefined : "One signature that lets Fides take exactly this amount.",
      action:
        onQie && balances && !approved ? (
          <button type="button" disabled={!fees || !funds || own} onClick={approve} className={cn(buttonVariants(), "h-11")}>
            Approve QUSDC
          </button>
        ) : undefined,
    },
    {
      title: "Create your delivery code",
      done: !!code,
      detail: code ? (
        "Ready. You'll see it on your order page."
      ) : signError ? (
        <span className="text-destructive">{signError}</span>
      ) : (
        "Your wallet signs a message. Free, and it moves no money."
      ),
      action: code ? undefined : (
        <button
          type="button"
          disabled={!approved || signing || own}
          onClick={() => void createCode()}
          className={cn(buttonVariants(), "h-11")}
        >
          {signing && <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
          Create delivery code
        </button>
      ),
    },
  ];

  const ready = onQie && fees && funds && approved && !!code && !own;

  return (
    <div className="grid gap-4">
      {own && (
        <p role="status" className="rounded-lg bg-yellow/30 px-4 py-3 text-sm">
          This is your own listing. Buyers pay from a different wallet.
        </p>
      )}
      <ol className="divide-y divide-border rounded-2xl border border-border">
        {rows.map((row, i) => (
          <li key={row.title} className="flex flex-wrap items-start gap-x-4 gap-y-3 px-4 py-4 sm:flex-nowrap sm:px-5">
            <span
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full border",
                row.done ? "border-green bg-green text-white" : "border-border text-muted-foreground",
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

      <button
        type="button"
        disabled={!ready}
        onClick={pay}
        className={cn(buttonVariants({ variant: "yellow", size: "lg" }), "h-14 w-full text-[17px]")}
      >
        Pay {qusdcText(price)}
      </button>
      <p className="text-center text-xs text-muted-foreground">
        The seller is paid at once. Your money is covered by their bond until the item is delivered.
      </p>
      {tx.dialog}
    </div>
  );
}
