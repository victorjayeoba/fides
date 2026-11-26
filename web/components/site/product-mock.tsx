import { Countdown, DayMonth } from "@/components/site/countdown";
import { Logo } from "@/components/site/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Sample data for the landing screenshot. Maturities are seconds from page load.
// Amounts follow the contract's quote math: 100 GILT30 at 99.00, 102 % margin → 9,705.88 USDC cash now.
const repos = [
  {
    id: 15,
    role: "Lender",
    counterparty: "0x7be4…0f13",
    repay: "9,706.99",
    rate: "4.10 %",
    due: 83_520,
    status: "open",
  },
  {
    id: 16,
    role: "Lender",
    counterparty: "0x7be4…0f13",
    repay: "9,713.90",
    rate: "4.25 %",
    due: 526_200,
    status: "open",
  },
  {
    id: 14,
    role: "Borrower",
    counterparty: "0x51c0…a9e2",
    repay: "9,740.26",
    rate: "4.25 %",
    due: 2_590_860,
    status: "open",
  },
  {
    id: 13,
    role: "Lender",
    counterparty: "0x7be4…0f13",
    repay: "9,706.99",
    rate: "4.10 %",
    due: -10_800,
    status: "repaid",
  },
] as const;

const label = "text-[10.5px] uppercase tracking-[.07em] text-muted-foreground";
const mono = "font-mono tabular-nums";

function Kpi({ title, value, unit, sub }: { title: string; value: string; unit?: string; sub: React.ReactNode }) {
  return (
    <div className="grid gap-1 bg-card px-4 py-3.5">
      <span className={label}>{title}</span>
      <span className={cn(mono, "text-lg leading-tight tracking-[-0.02em] md:text-[22px]")}>
        {value} {unit && <small className="text-xs tracking-normal text-muted-foreground">{unit}</small>}
      </span>
      <span className="text-xs text-muted-foreground">{sub}</span>
    </div>
  );
}

function MaturityLadder() {
  // x: day 0..30 → 24..676 · y: 0..10,000 USDC → 104..20
  const bars = [
    { x: 45.7, h: 81.5, amount: "9,706.99", label: "Tomorrow", kind: "in", anchor: "middle" },
    { x: 154.4, h: 81.6, amount: "9,713.90", label: "In 6 days", kind: "in", anchor: "middle" },
    { x: 667, h: 81.8, amount: "9,740.26", label: "In 30 days", kind: "out", anchor: "end" },
  ] as const;

  return (
    <div className="hidden content-start gap-2.5 rounded-[10px] border border-border px-4 py-3.5 sm:grid">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className={label}>Maturity ladder · next 30 days</span>
        <span className="flex gap-3.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <i className="size-2 rounded-[2px] bg-green" />
            You receive
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="size-2 rounded-[2px] bg-foreground" />
            You repay
          </span>
        </span>
      </div>
      <svg viewBox="0 0 700 132" className="block h-auto w-full" role="presentation">
        {[20, 62].map((y) => (
          <line key={y} x1="24" x2="676" y1={y} y2={y} strokeDasharray="2 4" className="stroke-border" />
        ))}
        <line x1="24" x2="676" y1="104" y2="104" className="stroke-border" />
        {bars.map((bar) => (
          <g key={bar.label}>
            <rect
              x={bar.x - 9}
              y={104 - bar.h}
              width="18"
              height={bar.h}
              rx="3"
              className={bar.kind === "in" ? "fill-green" : "fill-foreground"}
            />
            <text
              x={bar.anchor === "end" ? 676 : bar.x}
              y="15"
              textAnchor={bar.anchor}
              className="fill-foreground font-mono text-[10.5px]"
            >
              {bar.amount}
            </text>
            <text
              x={bar.anchor === "end" ? 676 : bar.x}
              y="122"
              textAnchor={bar.anchor}
              className="fill-muted-foreground text-[10.5px]"
            >
              {bar.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/** The console's Blotter (docs/UI.md §7.2), rendered as the landing-page product shot. */
export function ProductMock() {
  return (
    <div
      role="img"
      aria-label="Latera console showing the blotter: open repos, maturity ladder, and items that need attention"
      className="overflow-hidden rounded-xl border border-border bg-card text-left shadow-[0_1px_2px_rgba(12,10,8,.04),0_24px_60px_-24px_rgba(12,10,8,.14)]"
    >
      {/* browser chrome */}
      <div aria-hidden="true" className="flex h-[38px] items-center gap-3.5 border-b border-border bg-muted px-3.5">
        <span className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <i key={i} className="block size-2.5 rounded-full bg-[#DDDCD7]" />
          ))}
        </span>
        <span className="mx-auto h-[22px] w-full max-w-[340px] rounded-[5px] border border-border bg-card text-center font-mono text-[11.5px] leading-[20px] text-muted-foreground">
          latera.app/dashboard
        </span>
        <span className="w-[42px]" />
      </div>

      <div aria-hidden="true" className="text-[13px]">
        {/* console top bar */}
        <div className="flex h-[50px] items-center gap-7 border-b border-border px-5">
          <Logo size="sm" />
          <nav className="hidden gap-0.5 md:flex">
            <span className="inline-flex h-[30px] items-center rounded-md bg-muted px-2.5">Blotter</span>
            <span className="inline-flex h-[30px] items-center gap-1.5 rounded-md px-2.5 text-muted-foreground">
              Offers
              <span className="h-[18px] min-w-[18px] rounded-full bg-yellow px-[5px] text-center font-mono text-[11px] leading-[18px] font-medium text-foreground">
                2
              </span>
            </span>
            <span className="inline-flex h-[30px] items-center rounded-md px-2.5 text-muted-foreground">New repo</span>
            <span className="inline-flex h-[30px] items-center rounded-md px-2.5 text-muted-foreground">Proof</span>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden h-7 items-center gap-1.5 rounded-full border border-border px-2.5 text-xs whitespace-nowrap text-muted-foreground md:inline-flex">
              <span className="size-1.5 rounded-full bg-green" />
              Hedera Testnet
            </span>
            <span
              className={cn(
                mono,
                "inline-flex h-7 items-center rounded-full border border-border px-2.5 text-xs text-muted-foreground",
              )}
            >
              0x9f3a…8c21
            </span>
          </div>
        </div>

        <div className="grid gap-4 px-5 pt-[22px] pb-[26px]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2.5 text-[22px] tracking-[-0.02em]">
              Blotter
              <span className="rounded-full border border-dashed border-border px-2 py-[5px] text-[10px] leading-none tracking-[.06em] text-muted-foreground uppercase">
                Sample data
              </span>
            </h2>
            <span className={buttonVariants()}>+ New repo</span>
          </div>

          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-border bg-border md:grid-cols-4">
            <Kpi title="Cash lent · open" value="19,411.76" unit="USDC" sub="2 repos" />
            <Kpi title="Cash borrowed · open" value="9,705.88" unit="USDC" sub="1 repo" />
            <Kpi
              title="Collateral locked"
              value="300"
              unit="GILT30"
              sub={<span className={mono}>29,700.00 USDC market value</span>}
            />
            <Kpi
              title="Next maturity"
              value="Repo #15"
              sub={
                <>
                  in <Countdown inSeconds={83_520} />
                </>
              }
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[5fr_7fr]">
            <div className="grid content-start gap-2.5 rounded-[10px] border border-border px-4 py-3.5">
              <span className={label}>Needs you</span>
              <div>
                {[
                  {
                    pip: "bg-offered",
                    title: (
                      <>
                        Offer #17 from <span className={mono}>0x51c0…a9e2</span>
                      </>
                    ),
                    detail: "200 GILT30 · 19,411.76 USDC · 4.10 % · 1W",
                    action: "Review",
                  },
                  {
                    pip: "bg-destructive",
                    title: "Repo #14 underfunded",
                    detail: "repay 9,740.26 · balance 8,120.00",
                    action: "View",
                  },
                ].map((item, i) => (
                  <div
                    key={item.action}
                    className={cn(
                      "grid grid-cols-[8px_1fr_auto] items-center gap-2.5 py-[9px]",
                      i > 0 && "border-t border-border",
                    )}
                  >
                    <span className={cn("size-2 rounded-full", item.pip)} />
                    <div>
                      <div>{item.title}</div>
                      <div className={cn(mono, "text-xs text-muted-foreground")}>{item.detail}</div>
                    </div>
                    <span className="inline-flex h-7 items-center rounded-md border border-border bg-card px-2.5 text-xs">
                      {item.action}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <MaturityLadder />
          </div>

          <div className="overflow-x-auto rounded-[10px] border border-border">
            <div className="flex gap-0.5 border-b border-border px-2.5 py-2">
              {["All 4", "Open 3", "Offers 2", "Closed 1"].map((tab, i) => (
                <span
                  key={tab}
                  className={cn(
                    "rounded-md px-2.5 py-[5px] whitespace-nowrap",
                    i === 0 ? "bg-foreground text-background" : "text-muted-foreground",
                  )}
                >
                  {tab}
                </span>
              ))}
            </div>
            <table className="w-full min-w-[860px] border-collapse">
              <thead>
                <tr
                  className={cn(
                    label,
                    "[&>th]:bg-muted [&>th]:px-3.5 [&>th]:py-2.5 [&>th]:font-normal [&>th]:whitespace-nowrap",
                  )}
                >
                  <th className="text-left">Repo</th>
                  <th className="text-left">Role</th>
                  <th className="text-left">Counterparty</th>
                  <th className="text-left">Collateral</th>
                  <th className="text-right">Cash now</th>
                  <th className="text-right">Repay</th>
                  <th className="text-right">Rate</th>
                  <th className="text-left">Maturity</th>
                  <th className="text-left">Status</th>
                </tr>
              </thead>
              <tbody className="[&_td]:border-t [&_td]:border-border [&_td]:px-3.5 [&_td]:py-[11px] [&_td]:whitespace-nowrap">
                {repos.map((repo) => (
                  <tr key={repo.id}>
                    <td className={mono}>#{repo.id}</td>
                    <td>{repo.role}</td>
                    <td className={mono}>{repo.counterparty}</td>
                    <td className={mono}>100 GILT30</td>
                    <td className={cn(mono, "text-right")}>9,705.88</td>
                    <td className={cn(mono, "text-right")}>{repo.repay}</td>
                    <td className={cn(mono, "text-right")}>{repo.rate}</td>
                    <td>
                      <DayMonth inSeconds={repo.due} />{" "}
                      <span className="text-muted-foreground">
                        {repo.status === "repaid" ? (
                          "· repaid automatically"
                        ) : (
                          <>
                            · <Countdown inSeconds={repo.due} />
                          </>
                        )}
                      </span>
                    </td>
                    <td>
                      <span
                        className={cn(
                          "inline-flex h-[22px] items-center gap-1.5 rounded-full px-[9px] text-xs before:size-1.5 before:rounded-full before:bg-current",
                          repo.status === "open" ? "bg-open-soft text-open" : "bg-green-soft text-green",
                        )}
                      >
                        {repo.status === "open" ? "Open" : "Repaid"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
