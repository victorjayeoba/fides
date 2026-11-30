import type { Metadata } from "next";
import Link from "next/link";

import { Amount, ExplorerLink, Tile, label, mono, panel } from "@/components/dashboard/ui";
import { StatusBadge } from "@/components/fides/order-status";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";
import { CHAIN, explorerAddress, explorerTx } from "@/lib/chain/config";
import { qusdc, shortAddress, usd } from "@/lib/format";
import { TEAM_WALLETS, getTraction, type Traction, type TractionTotals } from "@/lib/traction";
import { cn } from "@/lib/utils";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Traction",
  description:
    "Every Fides bond, listing and order, read live from the contract on QIE Mainnet. Our own test wallets are labelled and counted apart.",
};

const ROLES = [
  "Deployer and fee treasury",
  "Demo buyer",
  "Relayer (submits riders' delivery codes)",
  "Founder's own QIE Wallet (dvpoq63551.qie), demo seller",
];

/** Server time is UTC, so say so rather than guess the viewer's zone. */
const utc = (unix: number) => `${new Date(unix * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC`;

const ROWS: { title: string; value: (t: TractionTotals) => React.ReactNode }[] = [
  { title: "Sellers with a bond", value: (t) => t.sellers },
  { title: "Bonded (QUSDC)", value: (t) => qusdc(t.bonded6) },
  { title: "Listings", value: (t) => t.listings },
  { title: "Orders", value: (t) => t.orders },
  { title: "Delivered", value: (t) => t.delivered },
  { title: "Open", value: (t) => t.open },
  { title: "Claimed back by buyers", value: (t) => t.claimed },
  { title: "Refunded by sellers", value: (t) => t.refunded },
  { title: "Order volume (QUSDC)", value: (t) => qusdc(t.volume6) },
  { title: "Unique buyer wallets", value: (t) => t.buyers },
];

function DemoTag() {
  return (
    <span className="ml-2 inline-flex h-5 items-center rounded-full bg-muted px-2 align-[1px] text-[11px] text-muted-foreground">
      demo
    </span>
  );
}

function Body({ t }: { t: Traction }) {
  const bondedQie = t.qie ? Number(t.all.bonded6) / 1e6 / t.qie.usd : null;
  return (
    <>
      <div className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-4">
        <Tile
          title="Bonded"
          sub={
            <>
              {bondedQie !== null && <>≈ {Math.round(bondedQie).toLocaleString("en-US")} QIE · </>}
              outside {qusdc(t.outside.bonded6)}
            </>
          }
        >
          <Amount value6={t.all.bonded6} />
        </Tile>
        <Tile title="Sellers with a bond" sub={`outside ${t.outside.sellers}`}>
          {t.all.sellers}
        </Tile>
        <Tile title="Orders" sub={`outside ${t.outside.orders} · ${t.all.delivered} delivered`}>
          {t.all.orders}
        </Tile>
        <Tile title="Order volume" sub={`outside ${qusdc(t.outside.volume6)}`}>
          <Amount value6={t.all.volume6} />
        </Tile>
      </div>

      <section aria-labelledby="split" className="mt-14">
        <h2 id="split" className="text-2xl tracking-[-0.01em]">
          All wallets, and outside wallets only
        </h2>
        <p className="mt-2 max-w-[62ch] text-sm text-muted-foreground">
          Outside means not one of our three wallets below. Sellers, bonds and listings are counted by the seller&apos;s
          wallet; orders, volume and buyers by the buyer&apos;s wallet. Bonds are what is locked in the contract right
          now; volume is every order ever placed.
        </p>
        <div className={cn(panel, "mt-5 overflow-x-auto")}>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className={cn(label, "[&>th]:bg-muted [&>th]:px-3.5 [&>th]:py-2.5 [&>th]:font-normal")}>
                <th className="text-left">
                  <span className="sr-only">Figure</span>
                </th>
                <th className="text-right">All wallets</th>
                <th className="text-right">Outside wallets</th>
                <th className="text-right">Team / demo</th>
              </tr>
            </thead>
            <tbody className="[&_td]:border-t [&_td]:border-border [&_td]:px-3.5 [&_td]:py-2.5 [&_th]:border-t [&_th]:border-border [&_th]:px-3.5 [&_th]:py-2.5">
              {ROWS.map((row) => (
                <tr key={row.title}>
                  <th scope="row" className="text-left font-normal">
                    {row.title}
                  </th>
                  <td className={cn(mono, "text-right")}>{row.value(t.all)}</td>
                  <td className={cn(mono, "text-right")}>{row.value(t.outside)}</td>
                  <td className={cn(mono, "text-right text-muted-foreground")}>{row.value(t.team)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={cn(panel, "mt-4 px-4 py-4 sm:px-5")}>
          <p className="text-sm">Team / demo wallets (ours, used for testing and the demo video)</p>
          <ul className="mt-3 grid gap-2 text-sm text-muted-foreground">
            {TEAM_WALLETS.map((a, i) => (
              <li key={a} className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                <ExplorerLink href={explorerAddress(a)} className={cn(mono, "text-foreground")}>
                  {shortAddress(a)}
                </ExplorerLink>
                <span>{ROLES[i]}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="orders" className="mt-14">
        <h2 id="orders" className="text-2xl tracking-[-0.01em]">
          Every order
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Newest first. Orders placed by our own wallets carry a <DemoTag /> tag.
        </p>
        {t.orders.length === 0 ? (
          <p className={cn(panel, "mt-5 px-4 py-8 text-center text-sm text-muted-foreground")}>No orders yet.</p>
        ) : (
          <ul className={cn(panel, "mt-5 divide-y divide-border")}>
            {t.orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 text-sm sm:px-5">
                <Link href={`/o/${o.id}`} className={cn(mono, "w-10 underline-offset-2 hover:underline")}>
                  #{o.id}
                </Link>
                <span className="min-w-0 flex-1 basis-[calc(100%-4.5rem)] truncate sm:basis-auto">
                  {o.title}
                  {o.demo && <DemoTag />}
                </span>
                <Amount value6={o.amount6} className="ml-14 sm:ml-0 sm:w-28 sm:text-right" />
                <StatusBadge status={o.status} />
                <span className={cn(mono, "text-xs text-muted-foreground")}>{utc(o.placedAt)}</span>
                <ExplorerLink href={explorerTx(o.tx)} className="text-xs text-muted-foreground">
                  Tx
                </ExplorerLink>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="source" className="mt-14 grid gap-1.5 text-sm text-muted-foreground">
        <h2 id="source" className={label}>
          Where these numbers come from
        </h2>
        <p>
          The{" "}
          <ExplorerLink href={explorerAddress(t.contract)} className="text-foreground">
            Fides contract
          </ExplorerLink>{" "}
          on {CHAIN.name}: its events from block <span className={mono}>{t.fromBlock.toLocaleString("en-US")}</span> to{" "}
          <span className={mono}>{t.toBlock.toLocaleString("en-US")}</span>, and each seller&apos;s and order&apos;s
          current state. Read {utc(t.readAt)}, refreshed every 60 seconds. No database.
        </p>
        {t.qie && (
          <p>
            1 QIE = <span className={mono}>{usd(t.qie.usd, 4)}</span> from the QIE Oracle (QIE/USD feed, updated{" "}
            {utc(t.qie.updatedAt)}).
          </p>
        )}
        <p>
          The same figures as JSON:{" "}
          <a href="/api/v1/traction" className={cn(mono, "text-foreground underline-offset-2 hover:underline")}>
            GET /api/v1/traction
          </a>
        </p>
      </section>
    </>
  );
}

export default async function TractionPage() {
  let t: Traction | null = null;
  try {
    t = await getTraction();
  } catch (error) {
    console.error("[traction]", error instanceof Error ? error.message : error);
  }
  return (
    <>
      <SiteNav />
      <main className="mx-auto max-w-[1080px] px-4 pt-10 pb-20 sm:px-6 sm:pt-16">
        <p className="text-xs tracking-[.08em] text-muted-foreground uppercase">Traction · live from {CHAIN.name}</p>
        <h1 className="mt-4 max-w-[24ch] text-[clamp(32px,4vw,48px)] leading-[1.05] tracking-[-0.018em] text-balance">
          Every number here is read from the contract.
        </h1>
        <p className="mt-4 max-w-[60ch] text-lg text-muted-foreground">
          Bonds, listings and orders on Fides, with our own test wallets shown apart so you can see what came from
          outside.
        </p>
        {t ? (
          <Body t={t} />
        ) : (
          <p role="alert" className="mt-10 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            QIE didn&apos;t answer just now. Refresh in a minute.
          </p>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
