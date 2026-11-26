import { CodeWindow, type CodeLine, type TokenKind } from "@/components/site/fragments/code-window";
import { Reveal } from "@/components/site/reveal";
import { SectionHeading } from "@/components/site/section-heading";
import { ADDRESSES, CHAIN, explorerAddress } from "@/lib/chain/config";
import { SITE_URL } from "@/lib/format";
import { ArrowUpRight } from "lucide-react";

// GET /api/v1/sellers/:handle returns a SellerView (lib/types.ts). Amounts are 6-decimal QUSDC integer strings.
const field = (indent: string, key: string, value: string, kind: TokenKind, comma = ","): CodeLine => [
  ["", indent],
  ["k", key],
  ["p", ": "],
  [kind, value],
  ["p", comma],
];

const curl: CodeLine[] = [
  [
    ["c", "curl "],
    ["s", `"${SITE_URL}/api/v1/sellers/tunde.qie"`],
  ],
];

const typescript: CodeLine[] = [
  [
    ["c", "const "],
    ["", "res "],
    ["p", "= "],
    ["c", "await "],
    ["", "fetch"],
    ["p", "("],
    ["s", `"${SITE_URL}/api/v1/sellers/tunde.qie"`],
    ["p", ");"],
  ],
  [
    ["c", "const "],
    ["", "seller "],
    ["p", "= "],
    ["c", "await "],
    ["", "res.json"],
    ["p", "();"],
  ],
  [
    ["c", "if "],
    ["p", "("],
    ["", "BigInt"],
    ["p", "("],
    ["", "seller.free6"],
    ["p", ") >= "],
    ["", "BigInt"],
    ["p", "("],
    ["", "price6"],
    ["p", ")) "],
    ["", "showBadge"],
    ["p", "();"],
  ],
];

const response: CodeLine[] = [
  [["p", "{"]],
  field("  ", '"address"', '"0x9f3a…8c21"', "s"),
  field("  ", '"name"', '"tunde.qie"', "s"),
  field("  ", '"bond6"', '"100000000"', "s"),
  field("  ", '"locked6"', '"40000000"', "s"),
  field("  ", '"free6"', '"60000000"', "s"),
  field("  ", '"since"', "1788220800", "n"),
  field("  ", '"delivered"', "48", "n"),
  field("  ", '"claimed"', "0", "n"),
  field("  ", '"refunded"', "1", "n", ""),
  [["p", "}"]],
];

const chips = ["Seller record", "Listings", "Orders", "CORS open"];

export function Developers() {
  const hasContract = !/^0x0{40}$/.test(ADDRESSES.fides);
  return (
    <section id="developers" aria-labelledby="developers-title" className="scroll-mt-16 px-6 py-14 sm:py-20">
      <div className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-12 lg:items-center">
        <Reveal className="min-w-0 lg:col-span-5">
          <SectionHeading
            id="developers-title"
            eyebrow="Developers"
            lead="Any app can check a seller"
            trail="before taking their money."
            body="The record lives in the contract. The trust API reads it for you, with no key."
          />
          <ul className="mt-8 flex flex-wrap gap-2">
            {chips.map((chip) => (
              <li key={chip} className="rounded-full border border-border bg-card px-3.5 py-1.5 text-sm">
                {chip}
              </li>
            ))}
          </ul>
          {hasContract && (
            <div className="mt-8 grid gap-2 text-sm">
              <p className="text-muted-foreground">Fides contract on {CHAIN.name}</p>
              <p className="font-mono text-[13px] break-all">{ADDRESSES.fides}</p>
              {CHAIN.explorer && (
                <a
                  href={`${explorerAddress(ADDRESSES.fides)}?tab=contract`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline-offset-2 hover:underline"
                >
                  Read the verified source
                  <ArrowUpRight aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              )}
            </div>
          )}
        </Reveal>

        <Reveal delay={0.06} className="min-w-0 lg:col-span-7">
          <CodeWindow
            tabs={[
              { label: "curl", lines: curl },
              { label: "TypeScript", lines: typescript },
            ]}
            status="200 OK"
            response={response}
          />
        </Reveal>
      </div>
    </section>
  );
}
