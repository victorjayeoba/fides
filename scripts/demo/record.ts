// Records the Fides demo video: seller bonds and lists → buyer pays on a phone → rider confirms with no wallet →
// a second order is claimed back from the bond → on-chain proof. CDP screencast frames are timestamped on a
// timeline that skips the waits (page loads, block confirmations); assemble.ts turns them into the mp4.
// Also saves the README screenshots (docs/screenshots/*.png) off camera along the way.
//   local:   hardhat node + dev-seed, `npx next dev -p 3103` in web/, then
//            web\node_modules\.bin\tsx scripts\demo\record.ts
//   mainnet: web\node_modules\.bin\tsx scripts\demo\record.ts --chain qie --base https://usefides.vercel.app
//   then:    web\node_modules\.bin\tsx scripts\demo\assemble.ts
// Flags: --headed, --no-shots. Reuses web/e2e/wallet-shim.ts (keys never leave Node, never printed).
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import type { BrowserContext, CDPSession, Frame, Locator, Page } from "playwright";
import { createTestWallet, installWallet, type TestWallet } from "../../web/e2e/wallet-shim";

const require = createRequire("D:/qie/web/package.json");
const { chromium } = require("playwright") as typeof import("playwright");
const { HDNodeWallet, Mnemonic } = require("ethers") as typeof import("ethers");

// ── config ────────────────────────────────────────────────────────────────────────────────────
const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const BASE = arg("base", "http://localhost:3103").replace(/\/+$/, "");
const CHAIN = arg("chain", "local") as "local" | "qie";
const local = CHAIN === "local";
const SHOTS = !process.argv.includes("--no-shots");
process.loadEnvFile(local ? "D:/qie/web/.env.development.local" : "D:/qie/.env");

const OUT = path.join(__dirname, "out");
const FRAMES = path.join(OUT, "frames");
const SHOT_DIR = "D:/qie/docs/screenshots";
const OVERLAY = path.join(__dirname, "overlay.js");
const STAGE_HTML = readFileSync(path.join(__dirname, "stage.html"), "utf8");

const RPC = local ? "http://127.0.0.1:8545" : (process.env.QIE_RPC ?? "https://rpc1mainnet.qie.digital");
const CHAIN_ID = local ? 31337 : 1990;
const EXPLORER = "https://mainnet.qie.digital";
const hardhatKey = (i: number) =>
  HDNodeWallet.fromMnemonic(
    Mnemonic.fromPhrase("test test test test test test test test test test test junk"),
    `m/44'/60'/0'/0/${i}`,
  ).privateKey;
const SELLER_KEY = local ? hardhatKey(1) : process.env.DEPLOYER_PRIVATE_KEY;
const BUYER_KEY = local ? hardhatKey(3) : process.env.BUYER_PRIVATE_KEY;
// Mainnet spend per run: 1 QUSDC bond top-up (withdrawable) + two 1 QUSDC orders (paid to our own seller, one
// claimed back from the bond) + gas.
const BOND = local ? "50" : "1";
const PRICE = local ? "40" : "1";
const TITLE = "Leather sneakers";
const IMAGE = "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=640&q=80";
// Next dev's floating "N" button would show up in the local rehearsal; production has none.
const HIDE_DEV = `document.addEventListener("DOMContentLoaded", () => {
  const s = document.createElement("style");
  s.textContent = "nextjs-portal{display:none!important}";
  document.head.append(s);
});`;
const WINDOW_MIN = 5;

const VIEW = { width: 1600, height: 900 }; // × 1.2 = 1920×1080 frames
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function api<T>(p: string): Promise<T> {
  const res = await fetch(BASE + p, { cache: "no-store" });
  if (!res.ok) throw new Error(`${p} answered ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

/** Polls `fn` until it returns a truthy value or the time runs out. */
async function until<T>(what: string, fn: () => Promise<T | undefined | null | false>, ms = 60_000): Promise<T> {
  const end = Date.now() + ms;
  let last: unknown;
  while (Date.now() < end) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (e) {
      last = e;
    }
    await sleep(400);
  }
  throw new Error(`timed out waiting for ${what}${last ? `: ${String(last)}` : ""}`);
}

// ── recorder: screencast of the page on camera; paused time is cut from the timeline ───────────
let t0 = Date.now();
let pausedMs = 0;
let pausedAt: number | null = Date.now(); // nothing is recorded until the first scene
const timeline = () => (Date.now() - t0 - pausedMs - (pausedAt ? Date.now() - pausedAt : 0)) / 1000;
const frames: { file: string; t: number }[] = [];
const writes: Promise<void>[] = [];
const marks: Record<string, number> = {};

let page: Page; // the top-level page on camera (it carries the overlay)
let cdp: CDPSession | null = null;
const sessions = new Map<Page, CDPSession>();

function pause() {
  pausedAt ??= Date.now();
}
async function resume() {
  if (pausedAt) pausedMs += Date.now() - pausedAt;
  pausedAt = null;
  await demo("nudge").catch(() => undefined);
}
/** Runs `fn` off the timeline (a load, a block confirmation): the viewer never sees the wait. */
async function cut<T>(fn: () => Promise<T>): Promise<T> {
  const was = pausedAt !== null;
  pause();
  try {
    const r = await fn();
    await sleep(400);
    return r;
  } finally {
    if (!was) await resume();
  }
}

async function onCamera(p: Page) {
  if (cdp) await cdp.send("Page.stopScreencast").catch(() => undefined);
  page = p;
  await p.bringToFront();
  let s = sessions.get(p);
  if (!s) {
    const session = await p.context().newCDPSession(p);
    session.on("Page.screencastFrame", ({ data, sessionId }) => {
      void session.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
      if (pausedAt || session !== cdp) return;
      const file = `${String(frames.length).padStart(6, "0")}.jpg`;
      frames.push({ file, t: timeline() });
      writes.push(writeFile(path.join(FRAMES, file), Buffer.from(data, "base64")));
    });
    sessions.set(p, session);
    s = session;
  }
  cdp = s;
  await s.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080 });
}

// ── on-camera helpers ─────────────────────────────────────────────────────────────────────────
const demo = <T>(fn: string, ...args: unknown[]) =>
  page.evaluate(([f, a]) => (window as any).__demo[f as string](...(a as unknown[])), [fn, args] as const) as Promise<T>;
const caption = (n: string | null, text = "") => demo("caption", n, text);

/** Scrolls `loc` into the middle of its own frame when it sits near an edge. */
async function reveal(loc: Locator) {
  await loc.waitFor({ state: "visible", timeout: 60_000 });
  const off = await loc.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top < 80 || r.bottom > innerHeight - 110;
  });
  if (off) {
    await loc.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
    await sleep(900);
  }
}

async function moveTo(loc: Locator) {
  await reveal(loc);
  const box = await loc.boundingBox(); // main-frame coordinates, also for elements inside the phone iframe
  if (!box) throw new Error("element has no box");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const [cx, cy] = await page.evaluate(() => JSON.parse(sessionStorage.getItem("__demo.cursor") ?? "[800,600]"));
  await demo("move", x, y, Math.min(1000, Math.max(450, Math.hypot(x - cx, y - cy) * 0.9)));
  return { x, y };
}

async function click(loc: Locator) {
  if (pausedAt) return loc.click(); // off camera: no cursor show
  const { x, y } = await moveTo(loc);
  await sleep(140);
  await demo("ripple", x, y);
  await loc.click();
  await sleep(350);
}

async function type(loc: Locator, text: string) {
  if (pausedAt) return loc.fill(text);
  await click(loc);
  await loc.fill("");
  await loc.pressSequentially(text, { delay: 60 });
  await sleep(250);
}

/** Pads a scene to at least `seconds` on the timeline so captions stay up long enough to read. */
async function scene(id: string, seconds: number, body: () => Promise<void>) {
  const start = timeline();
  marks[id] = start;
  console.log(`> ${id} @ ${start.toFixed(1)}s`);
  await body();
  const left = seconds - (timeline() - start);
  if (left > 0) await sleep(left * 1000);
}

/** Drives the transaction dialog on camera: Confirm (once per step), cut the block wait, then Done. */
async function tx(root: Page | Frame) {
  const dialog = root.getByRole("dialog").last();
  const confirm = dialog.getByRole("button", { name: "Confirm", exact: true });
  const done = dialog.getByRole("button", { name: "Done", exact: true });
  await dialog.waitFor({ timeout: 30_000 });
  await sleep(pausedAt ? 0 : 1000);
  await until(
    "the transaction to finish",
    async () => {
      if (await done.isVisible()) return true;
      if ((await confirm.isVisible()) && (await confirm.isEnabled())) {
        await click(confirm);
        if (!pausedAt) {
          await sleep(1300); // a beat of the spinner, then cut to the result
          pause();
          await until("the next step", async () => (await done.isVisible()) || (await confirm.isVisible()), 180_000);
          await sleep(300);
          await resume();
        }
      }
      return false;
    },
    240_000,
  );
  await sleep(pausedAt ? 0 : 1300);
  // Some panels re-render on success and close the dialog themselves.
  if (!(await done.isVisible())) return;
  const box = await done.boundingBox().catch(() => null);
  if (box && !pausedAt) {
    await demo("move", box.x + box.width / 2, box.y + box.height / 2, 500);
    await demo("ripple", box.x + box.width / 2, box.y + box.height / 2);
  }
  await done.click({ timeout: 3000 }).catch(() => undefined);
  await sleep(pausedAt ? 0 : 300);
}

/** Connects the test wallet off camera (same logic as e2e/flow.ts connect). */
async function connect(root: Page | Frame, address: string) {
  await cut(async () => {
    const chip = root.getByText(`${address.slice(0, 6)}…${address.slice(-4)}`.toLowerCase()).first();
    const prompt = root.getByRole("button", { name: "Connect wallet", exact: true }).first();
    const topBar = root.getByRole("button", { name: "Connect", exact: true }).first();
    const picker = root.getByRole("button", { name: "Fides Test Wallet" }).first();
    const waiting = root.getByText(/Waiting for wallet|Waiting…|Connecting…/).first();
    await root.waitForLoadState("load");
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
        quiet = (await waiting.isVisible()) ? 0 : quiet + 1;
        return quiet >= 5;
      },
      90_000,
    );
  });
}

async function stagePage(ctx: BrowserContext, who: string) {
  const p = await ctx.newPage();
  p.setDefaultNavigationTimeout(120_000);
  p.on("pageerror", (e) => console.log(`  [page error] ${e.message}`));
  await p.addInitScript({ path: OVERLAY });
  await p.route(`${BASE}/__stage`, (r) => r.fulfill({ contentType: "text/html", body: STAGE_HTML }));
  await p.goto(`${BASE}/__stage`);
  await p.evaluate((w) => (document.querySelector("#stage-who span")!.textContent = w), who);
  return { page: p, frame: p.frame({ name: "phone" })! };
}

/** Off-camera README screenshot of `url` at `width` (phone widths at 2x), in a fresh context with `wallet`. */
async function readmeShot(
  wallet: TestWallet | null,
  name: string,
  url: string,
  width: number,
  prep?: (p: Page) => Promise<void>,
) {
  if (!SHOTS) return;
  const phone = width < 600;
  const ctx = await page.context().browser()!.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    deviceScaleFactor: phone ? 2 : 1,
  });
  await ctx.addInitScript(HIDE_DEV);
  if (wallet) await installWallet(ctx, wallet);
  try {
    await cut(async () => {
      const p = await ctx.newPage();
      p.setDefaultNavigationTimeout(120_000);
      await p.goto(url, { waitUntil: "load" });
      await p.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
      if (prep) await prep(p);
      await sleep(1500);
      await p.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), fullPage: phone });
    });
    console.log(`  shot ${name}.png`);
  } catch (e) {
    console.log(`  shot ${name}.png failed: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    await ctx.close();
  }
}

// ── run ───────────────────────────────────────────────────────────────────────────────────────
async function main() {
  if (!SELLER_KEY || !BUYER_KEY) throw new Error("seller/buyer keys missing");
  rmSync(FRAMES, { recursive: true, force: true });
  mkdirSync(FRAMES, { recursive: true });
  mkdirSync(SHOT_DIR, { recursive: true });

  const seller = createTestWallet(SELLER_KEY, RPC, CHAIN_ID);
  const buyer = createTestWallet(BUYER_KEY, RPC, CHAIN_ID);
  const buyerTxs: string[] = [];
  const sendBuyer = buyer.request;
  buyer.request = async (method, params) => {
    const r = await sendBuyer(method, params);
    if (method === "eth_sendTransaction") buyerTxs.push(String(r));
    return r;
  };

  const health = await api<{ chainId: number; fides: string }>("/api/health");
  if (health.chainId !== CHAIN_ID) throw new Error(`site is on chain ${health.chainId}, expected ${CHAIN_ID}`);
  const sellerView = await api<{ name: string | null }>(`/api/v1/sellers/${seller.address}`);
  const handle = sellerView.name ?? seller.address;
  console.log(`base ${BASE}, chain ${CHAIN}, seller ${handle}`);
  // Compile/warm every route before the camera rolls.
  await Promise.all(
    ["/", "/dashboard", "/dashboard/bond", "/dashboard/listings", `/s/${handle}`, "/pay/1", "/o/1"].map((r) =>
      fetch(BASE + r).catch(() => undefined),
    ),
  );

  const browser = await chromium.launch({ headless: !process.argv.includes("--headed") });
  const ctxOpts = { viewport: VIEW, deviceScaleFactor: 1.2 };
  const sellerCtx = await browser.newContext(ctxOpts);
  await installWallet(sellerCtx, seller);
  const buyerCtx = await browser.newContext(ctxOpts);
  await installWallet(buyerCtx, buyer);
  const riderCtx = await browser.newContext(ctxOpts); // no wallet at all
  for (const ctx of [sellerCtx, buyerCtx, riderCtx]) await ctx.addInitScript(HIDE_DEV);

  const desk = await sellerCtx.newPage();
  desk.setDefaultNavigationTimeout(120_000);
  desk.on("pageerror", (e) => console.log(`  [page error] ${e.message}`));
  await desk.addInitScript({ path: OVERLAY });
  const B = await stagePage(buyerCtx, "Ada · buyer · her phone");
  const R = await stagePage(riderCtx, "Rider · any phone camera");

  try {
    // 1. Problem → product
    await desk.goto(`${BASE}/`, { waitUntil: "load" });
    await desk.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
    page = desk;
    await demo("card", "intro");
    await sleep(1200);
    await onCamera(desk);
    t0 = Date.now();
    pausedMs = 0;
    pausedAt = null;
    await scene("problem", 13, async () => {
      await sleep(4500);
      await demo("card", null);
      await sleep(900);
      await caption("01", "Fides: sellers lock money behind their .qie name.");
      await sleep(2500);
      await moveTo(desk.getByRole("link", { name: /Start selling/ }).first());
      await sleep(1200);
      await demo("scrollTo", 420, 2600);
      await sleep(1500);
    });

    // 2. Seller bonds and lists
    let listingId = 0;
    await scene("seller", 30, async () => {
      await demo("scrollTo", 0, 1200);
      await caption("02", "Tunde locks a QUSDC bond behind his .qie name.");
      await click(desk.getByRole("link", { name: /Start selling/ }).first());
      await cut(() => desk.waitForURL(/\/dashboard/));
      await connect(desk, seller.address);
      await sleep(1500);
      await click(desk.getByRole("link", { name: "Bond", exact: true }).first());
      await cut(async () => {
        await desk.waitForURL(/\/dashboard\/bond/);
        await desk.getByTestId("bond-total").waitFor();
      });
      await sleep(1000);
      await type(desk.getByLabel("Deposit amount"), BOND);
      await click(desk.getByRole("button", { name: "Deposit", exact: true }));
      await tx(desk);
      await sleep(700);

      await caption("02", "He lists an item with a price and a delivery deadline.");
      await click(desk.getByRole("link", { name: "Listings", exact: true }).first());
      await cut(() => desk.waitForURL(/\/dashboard\/listings/));
      await click(desk.getByRole("button", { name: "New listing" }).first());
      await type(desk.getByLabel("Title"), TITLE);
      await type(desk.getByLabel("Price (QUSDC)"), PRICE);
      const image = desk.getByLabel("Image URL (optional)");
      await click(image);
      await image.fill(IMAGE);
      await click(desk.getByRole("button", { name: "Custom", exact: true }));
      await type(desk.getByLabel("Minutes"), String(WINDOW_MIN));
      await click(desk.getByRole("button", { name: "Create listing" }));
      await tx(desk);
      const listing = await cut(() =>
        until("the listing on chain", async () =>
          (await api<{ id: number; title: string }[]>(`/api/v1/sellers/${seller.address}/listings`))
            .filter((l) => l.title === TITLE)
            .sort((a, b) => b.id - a.id)[0],
        ),
      );
      listingId = listing.id;
      console.log(`  listing #${listingId}`);
      await sleep(1500);
    });

    // Off camera: the order that will run out its deadline, placed early so mainnet's 5 minutes pass meanwhile.
    const buy = async () => {
      const f = B.frame;
      const buyLink = f.locator(`a[href$="/pay/${listingId}"]`).first();
      await click(buyLink);
      await cut(() => f.waitForURL(/\/pay\/\d+/));
      await connect(f, buyer.address);
      const approve = f.getByRole("button", { name: "Approve QUSDC" });
      const pay = f.getByRole("button", { name: /^Pay / });
      const createCode = f.getByRole("button", { name: "Create delivery code" });
      await until(
        "Pay to enable",
        async () => {
          if ((await createCode.isVisible()) && (await createCode.isEnabled())) {
            await click(createCode);
            await sleep(1200);
          } else if ((await approve.isVisible()) && (await approve.isEnabled())) {
            await click(approve);
            await tx(f);
          }
          return (await pay.isVisible()) && (await pay.isEnabled()) && !(await createCode.isVisible());
        },
        180_000,
      );
      await sleep(pausedAt ? 0 : 800);
      await click(pay);
      await tx(f);
      await cut(() => f.waitForURL(/\/o\/\d+/, { timeout: 60_000 }));
      return Number(new URL(f.url()).pathname.split("/").pop());
    };
    const late = await cut(async () => {
      await B.frame.goto(`${BASE}/s/${handle}`);
      return buy();
    });
    const lateOrder = await api<{ deadline: number }>(`/api/v1/orders/${late}`);
    console.log(`  order #${late} will run out its deadline`);

    // 3. Seller page: the trust card
    await onCamera(B.page);
    await cut(async () => {
      await B.frame.goto(`${BASE}/s/${handle}`);
      await B.frame.getByTestId("seller-delivered").waitFor();
    });
    await scene("seller-page", 13, async () => {
      await caption("03", "Buyers see the bond and the record before paying.");
      await sleep(1500);
      await moveTo(B.frame.getByRole("region", { name: "Seller's bond and record" }).or(B.frame.getByLabel("Seller's bond and record")).first());
      await sleep(3000);
      await moveTo(B.frame.getByTestId("seller-delivered"));
      await sleep(2500);
      await moveTo(B.frame.locator(`a[href$="/pay/${listingId}"]`).first());
    });
    await readmeShot(buyer, "seller", `${BASE}/s/${handle}`, 390);
    await readmeShot(buyer, "checkout", `${BASE}/pay/${listingId}`, 390, async (p) => {
      await p.getByRole("button", { name: /Create delivery code|Approve QUSDC|^Pay / }).first().waitFor({ timeout: 60_000 });
    });

    // 4. Buyer pays on her phone
    let first = 0;
    await scene("buyer", 35, async () => {
      await caption("04", "Ada pays Tunde directly. Part of his bond is locked for her order.");
      first = await buy();
      console.log(`  order #${first}`);
      await caption("04", "Her delivery code is a QR. She shows it when the item arrives.");
      await sleep(1500);
      const show = B.frame.getByRole("button", { name: "Show delivery code" });
      await connect(B.frame, buyer.address);
      await click(show);
      await B.frame.getByTestId("delivery-code").waitFor({ timeout: 60_000 });
      await sleep(800);
      await moveTo(B.frame.getByTestId("delivery-code"));
      await sleep(3000);
    });
    const codeText = (await B.frame.getByTestId("delivery-code").innerText()).trim();
    const qrPng = await B.frame
      .getByTestId("delivery-code")
      .locator("xpath=..")
      .locator("svg, canvas, img")
      .first()
      .screenshot()
      .catch(() => null);
    const riderLink = `${BASE}/o/${first}#c=${codeText.replace(/-/g, "")}`;
    await readmeShot(buyer, "order-qr", `${BASE}/o/${first}`, 390, async (p) => {
      await connect(p, buyer.address);
      await p.getByRole("button", { name: "Show delivery code" }).click();
      await p.getByTestId("delivery-code").waitFor({ timeout: 60_000 });
    });
    await readmeShot(null, "rider", riderLink, 390, async (p) => {
      await p.getByRole("button", { name: /Confirm delivery/ }).waitFor({ timeout: 60_000 });
    });

    // 5. Rider confirms with no wallet
    await onCamera(R.page);
    if (qrPng)
      await R.page.evaluate(
        (src) =>
          (document.getElementById("stage-img")!.innerHTML = `<img src="data:image/png;base64,${src}" alt=""/><span>Ada's QR,<br/>scanned with the camera</span>`),
        qrPng.toString("base64"),
      );
    await cut(async () => {
      await R.frame.goto(riderLink);
      await R.frame.getByRole("button", { name: /Confirm delivery/ }).waitFor({ timeout: 60_000 });
    });
    await scene("rider", 23, async () => {
      await caption("05", "The rider scans with a normal camera. No wallet, no app.");
      await sleep(2500);
      await moveTo(R.frame.getByText("Check this is the delivery you're holding:"));
      await sleep(2500);
      await click(R.frame.getByRole("button", { name: /Confirm delivery/ }));
      await sleep(1500);
      pause();
      await R.frame.getByText(/Delivered: order/).waitFor({ timeout: 120_000 });
      await sleep(300);
      await resume();
      await moveTo(R.frame.getByText(/Delivered: order/));
      await caption("05", "Delivered. Tunde's bond for this order unlocks.");
      await sleep(3500);
    });

    // 6. The other order passes its deadline: claim from the bond
    await onCamera(B.page);
    await demo("card", "cut", "5 minutes later: the other order never arrived");
    await scene("claim", 23, async () => {
      await sleep(2500);
      await cut(async () => {
        if (local) {
          const rpc = buyer.provider;
          await rpc.send("evm_increaseTime", [WINDOW_MIN * 60 + 1]);
          await rpc.send("evm_mine", []);
        } else {
          console.log("  waiting for the deadline on mainnet…");
          await until(
            "the deadline to pass",
            async () => ((await buyer.provider.getBlock("latest"))?.timestamp ?? 0) > lateOrder.deadline,
            9 * 60_000,
          );
        }
        await B.frame.goto(`${BASE}/o/${late}`);
        await connect(B.frame, buyer.address);
        await until(
          "the Claim button",
          async () => {
            if (await B.frame.getByRole("button", { name: /^Claim / }).isVisible()) return true;
            await B.frame.goto(`${BASE}/o/${late}`);
            await sleep(2000);
            return false;
          },
          120_000,
        );
      });
      await demo("card", null);
      await caption("06", "No delivery? Ada claims it back from the bond. No arguing.");
      await sleep(1800);
      await click(B.frame.getByRole("button", { name: /^Claim / }));
      await tx(B.frame);
      await cut(() =>
        until("Claimed status", async () => (await B.frame.getByTestId("order-status").innerText()).includes("Claimed")),
      );
      await moveTo(B.frame.getByTestId("order-status"));
      await sleep(3000);
    });
    const claimTx = buyerTxs.at(-1);

    // 7. Proof: the chain and the API
    await onCamera(desk);
    await scene("proof", local ? 14 : 18, async () => {
      if (!local && claimTx) {
        await cut(async () => {
          await desk.goto(`${EXPLORER}/tx/${claimTx}`, { waitUntil: "load" });
          await desk.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
          await sleep(2500);
        });
        await caption("07", "Everything is on QIE mainnet: the claim, the bond, every order.");
        await sleep(4000);
        await demo("scrollTo", 300, 1800);
        await sleep(2500);
      }
      const apiPath = `/api/v1/sellers/${handle}`;
      const json = await api<unknown>(apiPath);
      await cut(async () => {
        await desk.goto(BASE + apiPath, { waitUntil: "load" });
        // Built in Node: tsx's __name helper doesn't exist inside the page.
        const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
        const pretty = esc(JSON.stringify(json, null, 2))
          .replace(/"([^"]+)":/g, '<span style="color:#0c0a08">"$1"</span>:')
          .replace(/: "([^"]*)"/g, ': <span style="color:#0b7a48">"$1"</span>')
          .replace(/: (-?\d[\d.]*|true|false|null)/g, ': <span style="color:#2459c9">$1</span>');
        const url = esc(BASE.replace(/^https?:\/\//, "") + apiPath);
        const html =
          `<div style="display:inline-block;background:#f6f6f4;border:1px solid #e9e8e4;border-radius:10px;padding:10px 16px;color:#0c0a08;margin-bottom:26px"><b style="color:#0b7a48">GET</b> ${url}</div>` +
          `<pre style="margin:0;font:inherit">${pretty}</pre>`;
        await desk.evaluate((inner) => {
          for (const el of [...document.body.children]) if (!el.id.startsWith("__demo")) el.remove();
          const box = document.createElement("div");
          box.style.cssText =
            "position:fixed;inset:0;background:#fff;padding:56px 96px;box-sizing:border-box;overflow:hidden;" +
            "font:400 21px/1.45 'IBM Plex Mono',ui-monospace,Consolas,monospace;color:#6b6a66";
          box.innerHTML = inner;
          document.body.prepend(box);
          document.documentElement.style.background = "#fff";
        }, html);      });
      await caption("07", "Any app can read a seller's record from the open API.");
      await sleep(local ? 9000 : 7000);
    });

    // 8. Close
    await scene("close", 10, async () => {
      await caption(null);
      await demo("card", "outro");
      await sleep(9000);
    });

    pause();
    const end = timeline();
    await cdp?.send("Page.stopScreencast").catch(() => undefined);
    await Promise.all(writes);
    writeFileSync(
      path.join(OUT, "timeline.json"),
      JSON.stringify({ chain: CHAIN, end, scenes: marks, frames, listingId, orders: { first, late }, claimTx }, null, 2),
    );
    console.log(`recorded ${frames.length} frames, ${end.toFixed(1)} s`);

    // Desktop README shots last, so the dashboard shows the run's orders.
    await readmeShot(seller, "landing", `${BASE}/`, 1440, async (p) => {
      const h = await p.evaluate(() => document.querySelector("main > section")!.getBoundingClientRect().bottom + scrollY);
      await p.setViewportSize({ width: 1440, height: Math.ceil(h) });
      await sleep(1500);
    });
    await readmeShot(seller, "dashboard", `${BASE}/dashboard`, 1440, async (p) => {
      await connect(p, seller.address);
      await until("the overview to load", async () => (await p.locator('[aria-busy="true"]').count()) === 0, 90_000);
    });
    await readmeShot(seller, "bond", `${BASE}/dashboard/bond`, 1440, async (p) => {
      await connect(p, seller.address);
      await p.getByTestId("bond-total").waitFor();
    });
  } catch (e) {
    console.error(`FAIL ${e instanceof Error ? e.message : String(e)}`);
    for (const ctx of browser.contexts())
      for (const p of ctx.pages()) await p.screenshot({ path: path.join(OUT, `failure-${ctx.pages().indexOf(p)}-${Date.now()}.png`) }).catch(() => undefined);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
