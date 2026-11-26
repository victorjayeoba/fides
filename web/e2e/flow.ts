// End-to-end test of the whole Fides flow in a real browser (BUILD-PLAN §10 A9), driven through the UI text contract.
//   local:   npx hardhat node + dev-seed, `npx next dev -p 3102`, then `npm run e2e`
//   mainnet: npm run e2e -- --chain qie --base https://<site>   (SELLER and BUYER keys from the env or ../.env)
// Steps: seller bonds and lists → buyer pays and reveals the code → rider confirms with no wallet → second order
// is claimed after the deadline. Screenshots go to e2e/out/. Exit code 0 only if every check passes.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { Contract, HDNodeWallet, JsonRpcProvider, Mnemonic, formatUnits, keccak256 } from "ethers";
import { codeFromUrl, parseCode } from "../lib/code";
import type { OrderView, SellerView } from "../lib/types";
import { createTestWallet, installWallet, type TestWallet } from "./wallet-shim";

// ── config ────────────────────────────────────────────────────────────────────────────────────

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const BASE = arg("base", "http://localhost:3102").replace(/\/+$/, "");
const CHAIN = arg("chain", "local") as "local" | "qie";
const HEADED = process.argv.includes("--headed");
if (/\/\/127\.0\.0\.1[:/]/.test(BASE))
  console.warn(
    "note: `next dev` blocks its dev resources for 127.0.0.1 unless next.config allowedDevOrigins lists it; use localhost",
  );
const OUT = path.resolve(__dirname, "out");
mkdirSync(OUT, { recursive: true });

const here = path.resolve(__dirname, "..");
try {
  process.loadEnvFile(path.join(here, CHAIN === "local" ? ".env.development.local" : "../.env"));
} catch {
  // keys may come from the shell instead
}

const local = CHAIN === "local";
const RPC = local ? "http://127.0.0.1:8545" : (process.env.QIE_RPC ?? "https://rpc1mainnet.qie.digital");
const CHAIN_ID = local ? 31337 : 1990;
const QUSDC = local ? process.env.NEXT_PUBLIC_QUSDC_ADDRESS! : "0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5";
const hardhatKey = (i: number) =>
  HDNodeWallet.fromMnemonic(
    Mnemonic.fromPhrase("test test test test test test test test test test test junk"),
    `m/44'/60'/0'/0/${i}`,
  ).privateKey;
const SELLER_KEY = local ? hardhatKey(1) : (process.env.SELLER ?? process.env.DEPLOYER_PRIVATE_KEY);
const BUYER_KEY = local ? hardhatKey(3) : (process.env.BUYER ?? process.env.BUYER_PRIVATE_KEY);
const BOND = local ? "50" : "5";
const PRICE = local ? 10 : 1;
const PRICE6 = BigInt(PRICE) * 1_000_000n;
const WINDOW_MIN = 5;

// ── helpers ───────────────────────────────────────────────────────────────────────────────────

const provider = new JsonRpcProvider(RPC, CHAIN_ID, { staticNetwork: true, cacheTimeout: -1 });
const qusdc = new Contract(QUSDC, ["function balanceOf(address) view returns (uint256)"], provider);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let shot = 0;
let failures = 0;

function check(ok: boolean, what: string) {
  console.log(`  ${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures++;
  return ok;
}

async function snap(page: Page, name: string) {
  const file = path.join(OUT, `${String(++shot).padStart(2, "0")}-${name}.png`);
  await page.screenshot({ path: file, fullPage: true }).catch(() => undefined);
}

async function api<T>(p: string): Promise<T> {
  const res = await fetch(BASE + p, { cache: "no-store" });
  if (!res.ok) throw new Error(`${p} answered ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

/** Polls `fn` until it returns a truthy value or the time runs out. */
async function until<T>(what: string, fn: () => Promise<T | undefined | null | false>, ms = 45_000): Promise<T> {
  const end = Date.now() + ms;
  let last: unknown;
  while (Date.now() < end) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (e) {
      last = e;
    }
    await sleep(500);
  }
  throw new Error(`timed out waiting for ${what}${last ? `: ${String(last)}` : ""}`);
}

const balance6 = async (address: string) => (await qusdc.balanceOf(address)) as bigint;
const q = (v: bigint) => formatUnits(v, 6);

async function newPage(browser: Browser, wallet?: TestWallet) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  if (wallet) await installWallet(context, wallet);
  const page = await context.newPage();
  page.setDefaultNavigationTimeout(120_000); // `next dev` compiles each route on its first visit
  page.on("pageerror", (e) => console.log(`  [page error] ${e.message}`));
  return page;
}

/** Makes sure the test wallet is connected on this page: waits out "Waiting for wallet…", then uses an in-page
 *  "Connect wallet" prompt or the top-bar "Connect", then the "Fides Test Wallet" picker button. */
async function connect(page: Page, address: string) {
  const chip = page.getByText(`${address.slice(0, 6)}…${address.slice(-4)}`.toLowerCase()).first();
  const prompt = page.getByRole("button", { name: "Connect wallet", exact: true }).first();
  const topBar = page.getByRole("button", { name: "Connect", exact: true }).first();
  const picker = page.getByRole("button", { name: "Fides Test Wallet" }).first();
  const waiting = page.getByText(/Waiting for wallet|Waiting…|Connecting…/).first();
  await page.waitForLoadState("load");
  let quiet = 0;
  await until(
    "the wallet to connect",
    async () => {
      if (await chip.isVisible()) return true;
      for (const button of [picker, prompt, topBar]) {
        if (await button.isVisible()) {
          await button.click();
          quiet = 0;
          return false;
        }
      }
      // No chip on this page, nothing to click and no spinner for ~2 s: connected.
      quiet = (await waiting.isVisible()) ? 0 : quiet + 1;
      return quiet >= 4;
    },
    90_000,
  );
}

/** Runs the transaction dialog: Confirm (once per step) until Done shows, then closes it. */
async function confirmTx(page: Page, label: string) {
  const dialog = page.getByRole("dialog").last();
  const confirm = dialog.getByRole("button", { name: "Confirm", exact: true });
  const done = dialog.getByRole("button", { name: "Done", exact: true });
  await dialog.waitFor({ timeout: 20_000 });
  await until(
    `${label} to finish`,
    async () => {
      if (await done.isVisible()) return true;
      if ((await confirm.isVisible()) && (await confirm.isEnabled())) await confirm.click();
      return false;
    },
    120_000,
  );
  await snap(page, `${label}-done`);
  await done.click();
}

async function seller(addressOrName: string) {
  return api<SellerView>(`/api/v1/sellers/${addressOrName}`);
}

// ── flow ──────────────────────────────────────────────────────────────────────────────────────

async function main() {
  if (!SELLER_KEY || !BUYER_KEY) throw new Error("Set SELLER and BUYER keys for --chain qie");
  const sellerWallet = createTestWallet(SELLER_KEY, RPC, CHAIN_ID);
  const buyerWallet = createTestWallet(BUYER_KEY, RPC, CHAIN_ID);
  const health = await api<{ chainId: number; fides: string }>("/api/health");
  check(health.chainId === CHAIN_ID, `site is on chain ${CHAIN_ID}`);
  const handle = local ? "tunde.qie" : sellerWallet.address;
  console.log(`base ${BASE}, chain ${CHAIN}, seller ${sellerWallet.address}, buyer ${buyerWallet.address}`);

  // Compile every route once so the first visit in the flow isn't a cold `next dev` build.
  const routes = [
    "/dashboard",
    "/dashboard/setup",
    "/dashboard/bond",
    "/dashboard/listings",
    `/s/${handle}`,
    "/pay/1",
    "/o/1",
  ];
  await Promise.all(routes.map((r) => fetch(BASE + r).catch(() => undefined)));

  const browser = await chromium.launch({ headless: !HEADED });
  try {
    // 1. Seller: connect → setup → deposit → create the listing.
    console.log("1. seller bonds and lists");
    const s = await newPage(browser, sellerWallet);
    await s.goto(`${BASE}/dashboard`);
    await connect(s, sellerWallet.address);
    await snap(s, "seller-dashboard");
    await s.goto(`${BASE}/dashboard/setup`);
    await snap(s, "seller-setup");

    const before = await seller(sellerWallet.address);
    await s.goto(`${BASE}/dashboard/bond`);
    await connect(s, sellerWallet.address);
    await s.getByLabel("Deposit amount").fill(BOND);
    await s.getByRole("button", { name: "Deposit", exact: true }).click();
    await confirmTx(s, "deposit");
    const bonded = await until("the bond to grow", async () => {
      const v = await seller(sellerWallet.address);
      return BigInt(v.bond6) === BigInt(before.bond6) + BigInt(BOND) * 1_000_000n && v;
    });
    check(true, `bond ${q(BigInt(before.bond6))} → ${q(BigInt(bonded.bond6))} QUSDC`);
    const shownBond = await until("bond-total to update", async () => {
      const t = await s.getByTestId("bond-total").innerText();
      return t.includes(Number(q(BigInt(bonded.bond6))).toFixed(2)) && t;
    }).catch(() => "");
    check(!!shownBond, `bond page shows ${shownBond || "(stale)"}`);

    const title = `Test sneakers ${Date.now().toString(36).slice(-4)}`;
    await s.goto(`${BASE}/dashboard/listings`);
    await connect(s, sellerWallet.address);
    await s.getByRole("button", { name: "New listing" }).first().click();
    await s.getByLabel("Title").fill(title);
    await s.getByLabel("Price (QUSDC)").fill(String(PRICE));
    await s.getByRole("button", { name: "Custom", exact: true }).click();
    await s.getByLabel("Minutes").fill(String(WINDOW_MIN));
    await snap(s, "new-listing");
    await s.getByRole("button", { name: "Create listing" }).click();
    await confirmTx(s, "create-listing");
    const listing = await until("the listing on chain", async () =>
      (
        await api<{ id: number; title: string; deliveryWindow: number }[]>(
          `/api/v1/sellers/${sellerWallet.address}/listings`,
        )
      ).find((l) => l.title === title),
    );
    check(listing.deliveryWindow === WINDOW_MIN * 60, `listing #${listing.id} "${title}", ${WINDOW_MIN}-minute window`);

    // 2. Buyer: seller page → Buy → approve → code → pay → order page → show the code.
    console.log("2. buyer pays");
    const b = await newPage(browser, buyerWallet);
    const buy = async (n: number) => {
      await b.goto(`${BASE}/s/${handle}`);
      await snap(b, `seller-page-${n}`);
      await b
        .getByRole("link", { name: `Buy ${title}` })
        .or(b.getByRole("button", { name: `Buy ${title}` }))
        .first()
        .click();
      await b.waitForURL(/\/pay\/\d+/);
      await connect(b, buyerWallet.address);
      const approve = b.getByRole("button", { name: "Approve QUSDC" });
      const pay = b.getByRole("button", { name: /^Pay / });
      const createCode = b.getByRole("button", { name: "Create delivery code" });
      // Approve (only when the allowance is short) and the code signature, in whatever order the page asks.
      await until(
        "Pay to enable",
        async () => {
          if ((await approve.isVisible()) && (await approve.isEnabled())) {
            await approve.click();
            await confirmTx(b, `approve-${n}`);
          } else if ((await createCode.isVisible()) && (await createCode.isEnabled())) {
            await createCode.click();
            await sleep(1_000);
          }
          return (await pay.isVisible()) && (await pay.isEnabled()) && !(await createCode.isVisible());
        },
        90_000,
      );
      await snap(b, `checkout-${n}`);
      const paidFrom = await balance6(buyerWallet.address);
      await pay.click();
      await confirmTx(b, `pay-${n}`);
      await b.waitForURL(/\/o\/\d+/, { timeout: 30_000 });
      const orderId = Number(new URL(b.url()).pathname.split("/").pop());
      check(
        paidFrom - (await balance6(buyerWallet.address)) === PRICE6,
        `order #${orderId}: buyer paid ${PRICE}.00 QUSDC`,
      );
      return orderId;
    };

    const first = await buy(1);
    await connect(b, buyerWallet.address);
    await b.getByRole("button", { name: "Show delivery code" }).click();
    const codeText = await until("the delivery code", async () =>
      (await b.getByTestId("delivery-code").innerText()).trim(),
    );
    await snap(b, "delivery-code");
    const code = parseCode(codeText);
    const order1 = await api<OrderView>(`/api/v1/orders/${first}`);
    check(!!code && keccak256(code) === order1.codeHash, `code ${codeText} matches order #${first} on chain`);
    // The QR is the only big square graphic on the page; icons are small.
    const qrShown = await b.locator("svg, canvas, img").evaluateAll((els) =>
      els.some((el) => {
        const r = el.getBoundingClientRect();
        return r.width >= 120 && Math.abs(r.width - r.height) < 4;
      }),
    );
    check(qrShown, "QR is visible");

    // 3. Rider: no wallet, opens the QR link → Confirm delivery → Delivered.
    console.log("3. rider confirms");
    const deliveredBefore = (await seller(sellerWallet.address)).delivered;
    const r = await newPage(browser);
    const link = `${BASE}/o/${first}#c=${codeText.replace(/-/g, "")}`;
    check(codeFromUrl(link).code === code, "QR link carries the code");
    await r.goto(link);
    await snap(r, "rider");
    await r.getByRole("button", { name: /Confirm delivery/ }).click();
    await until(
      "Delivered status",
      async () => (await r.getByTestId("order-status").innerText()).includes("Delivered"),
      60_000,
    );
    await snap(r, "rider-delivered");
    check(
      (await api<OrderView>(`/api/v1/orders/${first}`)).status === "delivered",
      `order #${first} delivered on chain`,
    );
    await b.goto(`${BASE}/s/${handle}`);
    const shownDelivered = await until("seller-delivered to update", async () => {
      const t = await b.getByTestId("seller-delivered").innerText();
      return Number(t.match(/\d+/)?.[0]) === deliveredBefore + 1 && t;
    }).catch(() => "");
    check(!!shownDelivered, `seller page shows ${deliveredBefore + 1} delivered (${shownDelivered || "stale"})`);
    await snap(b, "seller-page-after-delivery");

    // 4. Claim: a second order, the deadline passes, the buyer claims from the bond.
    console.log("4. buyer claims");
    const second = await buy(2);
    const order2 = await api<OrderView>(`/api/v1/orders/${second}`);
    if (local) {
      await provider.send("evm_increaseTime", [WINDOW_MIN * 60 + 1]);
      await provider.send("evm_mine", []);
    } else {
      console.log(`  waiting for the ${WINDOW_MIN}-minute deadline on mainnet…`);
      await until(
        "the deadline to pass",
        async () => ((await provider.getBlock("latest"))?.timestamp ?? 0) > order2.deadline,
        8 * 60_000,
      );
    }
    const bondBefore = BigInt((await seller(sellerWallet.address)).bond6);
    const buyerBefore = await balance6(buyerWallet.address);
    await b.goto(`${BASE}/o/${second}`);
    await connect(b, buyerWallet.address);
    const claim = b.getByRole("button", { name: /^Claim / });
    await until(
      "the Claim button",
      async () => {
        if (await claim.isVisible()) return true;
        await b.reload();
        return false;
      },
      60_000,
    );
    await snap(b, "claimable");
    await claim.click();
    await confirmTx(b, "claim");
    await until(
      "Claimed status",
      async () => (await b.getByTestId("order-status").innerText()).includes("Claimed"),
      60_000,
    );
    await snap(b, "claimed");
    check((await balance6(buyerWallet.address)) - buyerBefore === PRICE6, `buyer got ${PRICE}.00 QUSDC back`);
    check(
      bondBefore - BigInt((await seller(sellerWallet.address)).bond6) === PRICE6,
      `seller bond went down by ${PRICE}.00 QUSDC`,
    );
  } catch (error) {
    failures++;
    console.error(`  FAIL ${error instanceof Error ? error.message : String(error)}`);
    for (const ctx of browser.contexts()) for (const p of ctx.pages()) await snap(p, "failure");
  } finally {
    await browser.close();
  }

  console.log(
    failures ? `\n${failures} check(s) failed. Screenshots in ${OUT}` : `\nAll checks passed. Screenshots in ${OUT}`,
  );
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
