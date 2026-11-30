"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { motion } from "motion/react";

import { useTx } from "@/components/dashboard/tx-dialog";
import { mono } from "@/components/dashboard/ui";
import { Tick } from "@/components/fides/delivered-stamp";
import { useQiePrice } from "@/components/site/qie-price";
import { buttonVariants } from "@/components/ui/button";
import { CHAIN } from "@/lib/chain/config";
import { actions, ensureAllowance, signCodeMessage } from "@/lib/chain/write";
import { deriveCode, hashCode, newSalt } from "@/lib/code";
import { duration, qie, qusdc, qusdcText, usd } from "@/lib/format";
import type { Address, Hex, ListingView } from "@/lib/types";
import { useBalances, usePoll } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { QIE_WALLET_URL, getWallet, useWallet, walletActions } from "@/lib/wallet";

/** About five orders' worth of gas at QIE's 1.125 gwei. */
const MIN_FEE_WEI = 10n ** 15n;
/** S2 drip rules (app/api/gas-drip): under 0.002 QIE and at least 1 QUSDC to pay with. */
const DRIP_BELOW_WEI = 2n * 10n ** 15n;
const DRIP_MIN_QUSDC6 = 1_000_000n;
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
type DeliveryCode = { salt: Hex; codeHash: Hex; address: Address };

/** Checkout step list: connect → network → fees → QUSDC → approve → delivery code → pay. */
export function Checkout({ listing, sellerName, feeBps }: { listing: ListingView; sellerName: string; feeBps: number }) {
  const router = useRouter();
  const wallet = useWallet();
  const { balances, reload } = useBalances();
  const tx = useTx();
  // The code is bound to the wallet that signed it, and used for one placeOrder attempt only: a fresh salt each time.
  const [code, setCodeState] = useState<DeliveryCode | null>(null);
  const codeRef = useRef<DeliveryCode | null>(null);
  const setCode = (c: DeliveryCode | null) => {
    codeRef.current = c;
    setCodeState(c);
  };
  const [signing, setSigning] = useState(false);
  // Pay button: "busy" while the wallet signs and QIE confirms, "paid" (green ✓) for the moment before /o/<id>.
  const [payState, setPayState] = useState<"idle" | "busy" | "paid">("idle");
  const [signError, setSignError] = useState<string | null>(null);

  const price = BigInt(listing.price6);
  const fee = (price * BigInt(feeBps)) / 10_000n; // the contract rounds down the same way
  const inWallet = wallet.status === "connected" || wallet.status === "wrong-network";
  const onQie = wallet.status === "connected";
  const own = !!wallet.address && wallet.address.toLowerCase() === listing.seller.toLowerCase();
  const fees = !!balances && BigInt(balances.qieWei) >= MIN_FEE_WEI;
  const funds = !!balances && BigInt(balances.qusdc6) >= price;
  const approved = !!balances && BigInt(balances.allowance6) >= price;
  const checking = onQie && !balances;
  const codeReady = !!code && code.address === wallet.address;

  // S1: short of QUSDC but holding QIE → offer a QIEDEX swap for exactly the shortfall. Any quote error
  // (503 swap_unavailable off mainnet, 422 no_liquidity) falls back to the plain QIEDEX link.
  const shortfall = onQie && balances && !funds ? price - BigInt(balances.qusdc6) : null;
  const quote = usePoll<{ qieWei: string; maxQieWei: string }>(
    shortfall && BigInt(balances!.qieWei) > 0n ? `/api/v1/quote/qie?amount6=${shortfall}` : null,
  ).data;
  const canSwap = !!quote && !!balances && BigInt(balances.qieWei) > BigInt(quote.maxQieWei);

  // QIE Oracle price, to put dollars next to the fee and swap figures.
  const qieUsd = useQiePrice(onQie)?.usd;
  const feeNote = qieUsd ? (
    <span className="block">
      <span className={mono}>0.001</span> {CHAIN.native.symbol} ≈ {usd(0.001 * qieUsd, 1)} covers about five orders · 1{" "}
      {CHAIN.native.symbol} = <span className={mono}>{usd(qieUsd, 4)}</span> (QIE Oracle)
    </span>
  ) : null;

  // S2: a new buyer with QUSDC but no QIE gets 0.01 QIE for fees from the relayer, once.
  const [drip, setDrip] = useState<{ state: "idle" | "sending" | "sent" } | { state: "failed"; error: string }>({
    state: "idle",
  });
  const canDrip =
    onQie &&
    !!balances &&
    !fees &&
    BigInt(balances.qieWei) < DRIP_BELOW_WEI &&
    BigInt(balances.qusdc6) >= DRIP_MIN_QUSDC6;
  const getDrip = async () => {
    setDrip({ state: "sending" });
    try {
      const res = await fetch("/api/gas-drip", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address: wallet.address }),
      });
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok)
        return setDrip({ state: "failed", error: body?.error?.message ?? "Free network fees aren't available right now." });
      setDrip({ state: "sent" });
      reload();
      setTimeout(reload, 3_000);
    } catch {
      setDrip({ state: "failed", error: "Couldn't reach Fides. Check your connection and try again." });
    }
  };

  const swap = () => {
    if (!shortfall || !quote) return;
    tx.start({
      title: "Swap QIE for QUSDC",
      summary: [
        `Buys exactly ${qusdcText(shortfall)} on QIEDEX`,
        `Spends about ${qie(quote.qieWei)} ${CHAIN.native.symbol}, at most ${qie(quote.maxQieWei)}`,
        `Any ${CHAIN.native.symbol} the swap doesn't need comes back to you`,
      ],
      run: () => actions.swapQieForQusdc(shortfall, BigInt(quote.maxQieWei)),
      onDone: reload,
    });
  };

  const createCode = async () => {
    setSigning(true);
    setSignError(null);
    setCode(null);
    const address = wallet.address;
    try {
      if (!address) throw new Error("Connect your wallet first.");
      const salt = newSalt();
      const c = deriveCode(await signCodeMessage(salt));
      try {
        window.localStorage.setItem(codeKey(salt), c);
      } catch {
        // storage blocked: the code can still be re-made by signing again on the order page
      }
      setCode({ salt, codeHash: hashCode(c), address });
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
    if (!codeReady) return;
    tx.start({
      title: `Pay ${qusdcText(price)}`,
      summary: [
        `${qusdcText(price)}: ${qusdc(price - fee)} to ${sellerName}, ${qusdc(fee)} Fides fee (${feeBps / 100} %)`,
        `${qusdcText(price)} of their bond is locked for you`,
        `Delivered within ${duration(listing.deliveryWindow)}, or you claim it back`,
      ],
      // Reads the code at run time, so "Try again" never resubmits a salt that already reached the chain.
      run: async () => {
        const c = codeRef.current;
        if (!c || c.address !== getWallet().address)
          return { ok: false, error: "Create your delivery code again before paying." };
        setPayState("busy");
        const r = await actions
          .placeOrder({
            listingId: listing.id,
            price6: price,
            deliveryWindow: listing.deliveryWindow,
            salt: c.salt,
            codeHash: c.codeHash,
          })
          .catch((e: unknown) => {
            setPayState("idle");
            throw e;
          });
        setPayState(r.ok ? "paid" : "idle");
        if (r.hash) setCode(null); // it reached the chain (paid or reverted): never reuse this code
        return r;
      },
      // Hold the green "Paid" for a beat, then go to the order.
      onDone: (r) => setTimeout(() => router.push(r.orderId ? `/o/${r.orderId}` : "/orders"), 600),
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
        <>
          <span className={mono}>{qie(balances!.qieWei)}</span>
          {feeNote}
        </>
      ) : (
        <>
          You need about <span className={mono}>0.001</span> {CHAIN.native.symbol} for fees. You have{" "}
          <span className={mono}>{qie(balances!.qieWei)}</span>.
          {feeNote}
          {drip.state === "sent" && <span className="block text-green">0.01 QIE sent for your fees.</span>}
          {drip.state === "failed" && (
            <span role="alert" className="block text-destructive">
              {drip.error}
            </span>
          )}
        </>
      ),
      action:
        canDrip && drip.state !== "sent" && drip.state !== "failed" ? (
          <button
            type="button"
            onClick={() => void getDrip()}
            disabled={drip.state === "sending"}
            className={cn(buttonVariants(), "h-11")}
          >
            {drip.state === "sending" && (
              <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
            )}
            Get free network fees
          </button>
        ) : undefined,
    },
    {
      title: `${qusdcText(price)} in your wallet`,
      done: funds,
      detail: !onQie ? undefined : checking ? (
        "Checking your wallet…"
      ) : funds ? undefined : (
        <>
          You have <span className={mono}>{qusdc(balances!.qusdc6)}</span> QUSDC.
          {quote && (
            <span className="block">
              Swap ≈ <span className={mono}>{qie(quote.qieWei)}</span> {CHAIN.native.symbol} (max{" "}
              <span className={mono}>{qie(quote.maxQieWei)}</span>) for the{" "}
              <span className={mono}>{qusdc(shortfall!)}</span> QUSDC you&apos;re missing
              {qieUsd ? <> (≈ {usd((Number(BigInt(quote.qieWei) / 10n ** 12n) / 1e6) * qieUsd)} at the QIE Oracle price)</> : null}.
              {!canSwap && " You don't have that much QIE."}
            </span>
          )}
        </>
      ),
      action: !shortfall ? undefined : canSwap ? (
        <button type="button" onClick={swap} disabled={own} className={cn(buttonVariants(), "h-11")}>
          Swap QIE for QUSDC on QIEDEX
        </button>
      ) : (
        <ExtLink href={QIEDEX}>Get QUSDC on QIEDEX</ExtLink>
      ),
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
      done: codeReady,
      detail: codeReady || payState === "paid" ? (
        "Ready. You'll see it on your order page."
      ) : code ? (
        <span className="text-destructive">You switched wallets. Create your delivery code again.</span>
      ) : signError ? (
        <span className="text-destructive">{signError}</span>
      ) : (
        "Your wallet signs a message. Free, and it moves no money."
      ),
      action: codeReady ? (
        <motion.span
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", duration: 0.3, bounce: 0.45 }}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-green-soft px-3 text-sm text-green"
        >
          Code ready
          <Tick className="size-3.5" delay={0.1} />
        </motion.span>
      ) : (
        <button
          type="button"
          disabled={!approved || signing || own}
          onClick={() => void createCode()}
          className={cn(buttonVariants(), "h-11")}
        >
          {/* Both labels share one grid cell so the button keeps its width; the hidden one has no accessible name. */}
          <span className="grid justify-items-center [&>*]:col-start-1 [&>*]:row-start-1">
            <span className={cn(signing && "invisible")}>Create delivery code</span>
            <span className={cn("inline-flex items-center gap-2", !signing && "invisible")}>
              <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
              Waiting for your wallet…
            </span>
          </span>
        </button>
      ),
    },
  ];

  const ready = onQie && fees && funds && approved && codeReady && !own;
  const paid = payState === "paid";
  // The step the buyer is on gets a brief tint, so the eye follows the flow down the list.
  const current = paid ? -1 : rows.findIndex((r) => !r.done);

  return (
    <div className="grid gap-4">
      {own && (
        <p role="status" className="rounded-lg bg-yellow/30 px-4 py-3 text-sm">
          This is your own listing. Buyers pay from a different wallet.
        </p>
      )}
      <ol className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
        {rows.map((row, i) => {
          // After paying, the polled balances drop (allowance, QUSDC): keep every step ticked until we move on.
          const done = row.done || paid;
          return (
          <li
            key={row.title}
            className="relative isolate flex flex-wrap items-start gap-x-4 gap-y-3 px-4 py-4 sm:flex-nowrap sm:px-5"
          >
            {i === current && (
              <motion.span
                aria-hidden="true"
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={{ delay: 0.35, duration: 0.3 }}
                className="pointer-events-none absolute inset-0 -z-10 bg-yellow/25"
              />
            )}
            {i < rows.length - 1 && (
              // The line down to the next step's circle; it fills green once this step is done.
              <span
                aria-hidden="true"
                className="absolute top-11 bottom-[calc(-1rem-1px)] left-[calc(1rem+13px)] w-0.5 bg-border sm:left-[calc(1.25rem+13px)]"
              >
                <span
                  className={cn(
                    "absolute inset-0 origin-top bg-green transition-transform duration-300 ease-out motion-reduce:transition-none",
                    done ? "scale-y-100" : "scale-y-0",
                  )}
                />
              </span>
            )}
            <span
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full border transition-colors duration-200",
                done ? "border-green bg-green text-white" : "border-border bg-background text-muted-foreground",
              )}
            >
              {done ? <Tick className="size-4" /> : <span className="font-mono text-xs">{i + 1}</span>}
            </span>
            <div className="min-w-0 flex-1 basis-[calc(100%-2.75rem)] sm:basis-auto">
              <p>
                {row.title}
                <span className="sr-only">{done ? " (done)" : " (not done)"}</span>
              </p>
              {row.detail && <div className="mt-0.5 text-sm text-muted-foreground">{row.detail}</div>}
            </div>
            {row.action && !paid && <div className="ml-11 shrink-0 sm:ml-0 sm:self-center">{row.action}</div>}
          </li>
          );
        })}
      </ol>

      <button
        type="button"
        disabled={!ready && !paid}
        onClick={pay}
        className={cn(
          buttonVariants({ variant: "yellow", size: "lg" }),
          "h-14 w-full text-[17px] transition-colors duration-200",
          paid && "pointer-events-none bg-green text-white hover:bg-green",
        )}
      >
        {/* Keyed so each label fades in over the last. */}
        <motion.span
          key={payState}
          initial={payState === "idle" ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="inline-flex items-center gap-2"
        >
          {payState === "busy" ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
              Confirm in your wallet…
            </>
          ) : paid ? (
            <>
              <Tick className="size-5" />
              Paid
            </>
          ) : (
            <>Pay {qusdcText(price)}</>
          )}
        </motion.span>
      </button>
      <p className="text-center text-xs text-muted-foreground">
        The seller is paid at once. Your money is covered by their bond until the item is delivered.
      </p>
      {tx.dialog}
    </div>
  );
}
