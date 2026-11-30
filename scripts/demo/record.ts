// Records the Fides demo video (notes/VIDEO-PLAN.md scenes 01–09): DM cold open → brand → seller bonds → seller
// page → buyer pays on a phone → rider scans and confirms with no wallet → a second order is claimed back from the
// bond → proof montage → QIE strip. CDP screencast frames are timestamped on a timeline that skips the waits (page
// loads, block confirmations). Every click, step and transition is logged as a sound cue and key numbers as zooms;
// assemble.ts turns frames + cues + scripts/demo/out/voice/*.wav + scripts/demo/sfx/* into the mp4.
// Also saves the README screenshots (docs/screenshots/*.png) off camera along the way.
//   local:   hardhat node + dev-seed, `npx next dev -p 3103` in web/, then
//            web\node_modules\.bin\tsx scripts\demo\record.ts
//   mainnet: web\node_modules\.bin\tsx scripts\demo\record.ts --chain qie --base https://usefides.vercel.app
//   then:    web\node_modules\.bin\tsx scripts\demo\assemble.ts
// Needs scripts/demo/out/hardhat-test.txt (`npx hardhat test > …` in contracts/) for the terminal card.
// Flags: --headed, --no-shots, --title, --image. Reuses web/e2e/wallet-shim.ts (keys stay in Node, never printed).
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
const DM_HTML = readFileSync(path.join(__dirname, "dm.html"), "utf8");
const DM_POPS = [0.3, 1.1, 2.1]; // bubble delays in dm.html; the last one (3.4 s) gets a thud
const durations: Record<string, { seconds: number }> = existsSync(path.join(OUT, "voice/durations.json"))
  ? JSON.parse(readFileSync(path.join(OUT, "voice/durations.json"), "utf8"))
  : {};

const RPC = local ? "http://127.0.0.1:8545" : (process.env.QIE_RPC ?? "https://rpc1mainnet.qie.digital");
const CHAIN_ID = local ? 31337 : 1990;
const EXPLORER = "https://mainnet.qie.digital";
const FIDES = local ? process.env.NEXT_PUBLIC_FIDES_ADDRESS! : "0xa8F016d97E95e6fF9493Ab23809326a2dDe84eaa";
const hardhatKey = (i: number) =>
  HDNodeWallet.fromMnemonic(
    Mnemonic.fromPhrase("test test test test test test test test test test test junk"),
    `m/44'/60'/0'/0/${i}`,
  ).privateKey;
const SELLER_KEY = local ? hardhatKey(1) : process.env.DEPLOYER_PRIVATE_KEY;
const BUYER_KEY = local ? hardhatKey(3) : process.env.BUYER_PRIVATE_KEY;
// Mainnet spend per run: 1 QUSDC bond top-up (withdrawable) + two 1.00 orders on the existing listing (paid to our
// own seller, one claimed back from the bond) + gas. No new listing: the dialog is shown and cancelled.
const BOND = local ? "50" : "1";
const TITLE = arg("title", "Air Max 90, size 42");
// Next dev's floating "N" button would show up in the local rehearsal; production has none.
const HIDE_DEV = `document.addEventListener("DOMContentLoaded", () => {
  const s = document.createElement("style");
  s.textContent = "nextjs-portal{display:none!important}";
  document.head.append(s);
});`;

const VIEW = { width: 1600, height: 900 }; // × 1.2 = 1920×1080 frames
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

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
const cues: { t: number; kind: string }[] = []; // sound effects: tap, pop, coin, beep, chime, stamp, whoosh, thud, tick
const zooms: { t: number; d: number; cx: number; cy: number }[] = []; // punch-ins, centre as a fraction of the frame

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
/** Logs a sound cue `offset` seconds from now (on the timeline). */
function cue(kind: string, offset = 0) {
  if (!pausedAt) cues.push({ t: +(timeline() + offset).toFixed(3), kind });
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

/** A 300 ms dip through white with a whoosh: fade the old page out, run `swap` off the timeline, fade back in. */
async function transition(swap: () => Promise<void>) {
  cue("whoosh");
  await demo("card", "blank");
  await sleep(320);
  await cut(async () => {
    await swap();
    await demo("card", "blank");
    await sleep(200);
  });
  await demo("card", null);
  await sleep(320);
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
    return r.top < 80 || r.bottom > innerHeight - 140;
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
  await demo("move", x, y, Math.min(900, Math.max(400, Math.hypot(x - cx, y - cy) * 0.8)));
  return { x, y };
}

async function click(loc: Locator) {
  if (pausedAt) return loc.click(); // off camera: no cursor show
  const { x, y } = await moveTo(loc);
  await sleep(120);
  cue("tap");
  await demo("ripple", x, y);
  await loc.click();
  await sleep(300);
}

async function type(loc: Locator, text: string) {
  if (pausedAt) return loc.fill(text);
  await click(loc);
  await loc.fill("");
  await loc.pressSequentially(text, { delay: 60 });
  await sleep(200);
}

/** Punch-in zoom centred on `loc`, held for `hold` ms (logged in timeline.json too). */
async function punch(loc: Locator, hold = 1600) {
  await reveal(loc);
  const box = await loc.boundingBox();
  if (!box || pausedAt) return;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  zooms.push({ t: +timeline().toFixed(3), d: (hold + 800) / 1000, cx: x / VIEW.width, cy: y / VIEW.height });
  await demo("punch", x, y, 1.25, hold); // in-page CSS zoom (ffmpeg zoompan dropped frames)
}

/** Pads a scene to its voiceover (+ breathing room) or `min` seconds, whichever is longer. */
async function scene(id: string, min: number, body: () => Promise<void>) {
  const start = timeline();
  marks[id] = start;
  console.log(`> ${id} @ ${start.toFixed(1)}s`);
  await body();
  const need = Math.max(min, (durations[id]?.seconds ?? 0) + 1.2);
  const left = need - (timeline() - start);
  if (left > 0) await sleep(left * 1000);
}

/** Drives the transaction dialog on camera: Confirm (once per step), cut the block wait, then Done. */
async function tx(root: Page | Frame, doneCue = "pop") {
  const dialog = root.getByRole("dialog").last();
  const confirm = dialog.getByRole("button", { name: "Confirm", exact: true });
  const done = dialog.getByRole("button", { name: "Done", exact: true });
  await dialog.waitFor({ timeout: 30_000 });
  await sleep(pausedAt ? 0 : 900);
  await until(
    "the transaction to finish",
    async () => {
      if (await done.isVisible()) return true;
      if ((await confirm.isVisible()) && (await confirm.isEnabled())) {
        await click(confirm);
        if (!pausedAt) {
          await sleep(1100); // a beat of the spinner, then cut to the result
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
  cue(doneCue);
  await sleep(pausedAt ? 0 : 1300);
  if (!(await done.isVisible())) return;
  const box = await done.boundingBox().catch(() => null);
  if (box && !pausedAt) {
    await demo("move", box.x + box.width / 2, box.y + box.height / 2, 450);
    cue("tap");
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

/** Waits until nothing on the page (or phone) is loading, so a scene never opens on skeletons. */
const settle = (root: Page | Frame) =>
  until("the page to settle", async () => (await root.locator('[aria-busy="true"]').count()) === 0, 60_000).catch(
    () => undefined,
  );

async function stagePage(ctx: BrowserContext, who: string) {
  const p = await ctx.newPage();
  p.setDefaultNavigationTimeout(120_000);
  p.on("pageerror", (e) => console.log(`  [page error] ${e.message.slice(0, 120)}`));
  await p.addInitScript({ path: OVERLAY });
  await p.route(`${BASE}/__stage`, (r) => r.fulfill({ contentType: "text/html", body: STAGE_HTML }));
  await p.route(`${BASE}/__dm`, (r) => r.fulfill({ contentType: "text/html", body: DM_HTML }));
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
      await settle(p);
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

/** Replaces a JSON page's body with a pretty, coloured view of `json` and a GET line. */
async function prettyJson(p: Page, apiPath: string, json: unknown) {
  const pretty = esc(JSON.stringify(json, null, 2))
    .replace(/"([^"]+)":/g, '<span style="color:#0c0a08">"$1"</span>:')
    .replace(/: "([^"]*)"/g, ': <span style="color:#0b7a48">"$1"</span>')
    .replace(/: (-?\d[\d.]*|true|false|null)/g, ': <span style="color:#2459c9">$1</span>');
  const url = esc(BASE.replace(/^https?:\/\//, "") + apiPath);
  const html =
    `<div style="display:inline-block;background:#f6f6f4;border:1px solid #e9e8e4;border-radius:10px;padding:10px 16px;color:#0c0a08;margin-bottom:26px"><b style="color:#0b7a48">GET</b> ${url}</div>` +
    `<pre style="margin:0;font:inherit">${pretty}</pre>`;
  await p.evaluate((inner) => {
    for (const el of [...document.body.children]) if (!el.id.startsWith("__demo")) el.remove();
    const box = document.createElement("div");
    box.style.cssText =
      "position:fixed;inset:0;background:#fff;padding:56px 96px;box-sizing:border-box;overflow:hidden;" +
      "font:400 19px/1.42 'IBM Plex Mono',ui-monospace,Consolas,monospace;color:#6b6a66";
    box.innerHTML = inner;
    document.body.prepend(box);
    document.documentElement.style.background = "#fff";
  }, html);
}

/** The terminal card: the real `npx hardhat test` output, invariant walk and the passing line. */
function terminalText() {
  const file = path.join(OUT, "hardhat-test.txt");
  if (!existsSync(file)) return null;
  const lines = readFileSync(file, "utf8").replace(/\r/g, "").split("\n");
  // The first suites, the invariant walk, then the passing line: what fits on one card.
  const from = Math.max(0, lines.findIndex((l) => l.includes("invariants")));
  const passing = lines.find((l) => /\d+ passing/.test(l)) ?? "";
  const head = lines.filter((l) => l.trim()).slice(0, 14);
  const body = [...head, "  …", "", ...lines.slice(from, from + 4), "", passing];
  return (
    `<span class="hi">$</span> npx hardhat test\n\n` +
    body
      .map((l) => esc(l))
      .map((l) => (l.includes("passing") ? `<span class="hi">${l}</span>` : l.replace(/✔/g, '<span class="ok">✔</span>')))
      .join("\n")
  );
}

// ── run ───────────────────────────────────────────────────────────────────────────────────────
async function main() {
  if (!SELLER_KEY || !BUYER_KEY) throw new Error("seller/buyer keys missing");
  rmSync(FRAMES, { recursive: true, force: true });
  mkdirSync(FRAMES, { recursive: true });
  mkdirSync(SHOT_DIR, { recursive: true });

  const seller = createTestWallet(SELLER_KEY, RPC, CHAIN_ID);
  const buyer = createTestWallet(BUYER_KEY, RPC, CHAIN_ID);
  // Log every hash (public) and pad gas by 50% when the app sends none: QIE under-estimates.
  for (const [who, w] of [["seller", seller], ["buyer", buyer]] as const) {
    const send = w.request;
    w.request = async (method, params = []) => {
      if (method === "eth_sendTransaction") {
        const tx = params[0] as { to: string; data?: string; value?: string; gas?: string };
        if (!tx.gas) {
          const est = await w.provider.estimateGas({ from: w.address, to: tx.to, data: tx.data, value: tx.value ? BigInt(tx.value) : 0n });
          tx.gas = "0x" + ((est * 3n) / 2n).toString(16);
        }
        const hash = String(await send(method, params));
        console.log(`  tx ${who} ${hash}`);
        return hash;
      }
      return send(method, params);
    };
  }

  const health = await api<{ chainId: number; fides: string }>("/api/health");
  if (health.chainId !== CHAIN_ID) throw new Error(`site is on chain ${health.chainId}, expected ${CHAIN_ID}`);
  const sellerView = await api<{ name: string | null }>(`/api/v1/sellers/${seller.address}`);
  const handle = sellerView.name ?? seller.address;
  const listing = (await api<{ id: number; title: string; active: boolean }[]>(`/api/v1/sellers/${seller.address}/listings`))
    .filter((l) => l.title === TITLE && l.active)
    .sort((a, b) => b.id - a.id)[0];
  if (!listing) throw new Error(`no active listing "${TITLE}" for the seller`);
  const listingId = listing.id;
  console.log(`base ${BASE}, chain ${CHAIN}, seller ${handle}, listing #${listingId}`);
  await Promise.all(
    ["/", "/dashboard", "/dashboard/bond", "/dashboard/listings", `/s/${handle}`, `/pay/${listingId}`, "/o/1", "/traction"].map(
      (r) => fetch(BASE + r).catch(() => undefined),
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
  desk.on("pageerror", (e) => console.log(`  [page error] ${e.message.slice(0, 120)}`));
  await desk.addInitScript({ path: OVERLAY });
  const B = await stagePage(buyerCtx, "Ada · buyer · her phone");
  const R = await stagePage(riderCtx, "Rider · any phone camera");

  // Ready the seller's dashboard off camera.
  await desk.goto(`${BASE}/dashboard/bond`, { waitUntil: "load" });
  await connect(desk, seller.address);
  await desk.getByTestId("bond-total").waitFor({ timeout: 60_000 });
  await settle(desk);

  try {
    // 01 cold open: the DM thread
    await B.frame.goto(`${BASE}/__dm`);
    page = B.page;
    await demo("caption", "01", "You pay first. Then you hope.");
    await B.page.evaluate(() => (document.querySelector("#stage-who span")!.textContent = "Instagram DM"));
    await B.frame.goto(`${BASE}/__dm`); // restart the bubble animations with the camera rolling
    await onCamera(B.page);
    t0 = Date.now();
    pausedMs = 0;
    pausedAt = null;
    await demo("move", 1540, 860, 1); // park the cursor until it has work
    for (const d of DM_POPS) cue("pop", d);
    cue("thud", 3.4);
    await scene("01", 7, async () => {
      await sleep(5200);
    });

    // 02 brand
    await scene("02", 5, async () => {
      cue("whoosh-big");
      cue("riser", 0.2);
      await demo("card", "brand");
      await sleep(4200);
    });

    // 03 seller bonds, opens the listing form
    await scene("03", 18, async () => {
      await transition(async () => {
        await onCamera(desk);
        await demo("card", "blank");
      });
      await caption("03", "Tunde locks a QUSDC bond behind his name.");
      await sleep(900);
      await punch(desk.getByTestId("bond-total"), 900);
      await type(desk.getByLabel("Deposit amount"), BOND);
      await click(desk.getByRole("button", { name: "Deposit", exact: true }));
      await tx(desk, "coin");
      await sleep(600);
      await punch(desk.getByTestId("bond-total"), 1400);
      await caption("03", "Then he lists what he sells.");
      cue("whoosh");
      // The top bar's "New listing" is a link to /dashboard/listings?new=1, which opens the form.
      await click(desk.getByRole("link", { name: "New listing" }).or(desk.getByRole("button", { name: "New listing" })).first());
      await cut(async () => {
        await desk.getByLabel("Title").waitFor({ timeout: 60_000 });
        await settle(desk);
      });
      await type(desk.getByLabel("Title"), TITLE);
      await type(desk.getByLabel("Price (QUSDC)"), "1");
      const sample = desk.getByRole("button", { name: /Use sample photo/ }).first();
      if (await sample.isVisible().catch(() => false)) await click(sample);
      await moveTo(desk.getByRole("button", { name: "Create listing" }));
      await sleep(1400);
      // Already listed on chain (listing #1): close the form instead of creating a duplicate.
      await desk.keyboard.press("Escape");
      await sleep(500);
    });

    // Off camera: the order that will run out its deadline, placed early so mainnet's 5 minutes pass meanwhile.
    const buy = async () => {
      const f = B.frame;
      const buyLink = f.locator(`a[href$="/pay/${listingId}"]`).first();
      await click(buyLink);
      await cut(async () => {
        await f.waitForURL(/\/pay\/\d+/);
      });
      await connect(f, buyer.address);
      await cut(() => settle(f));
      const approve = f.getByRole("button", { name: "Approve QUSDC" });
      const pay = f.getByRole("button", { name: /^Pay / });
      const createCode = f.getByRole("button", { name: "Create delivery code" });
      await until(
        "Pay to enable",
        async () => {
          if ((await createCode.isVisible()) && (await createCode.isEnabled())) {
            await click(createCode);
            await sleep(900);
            cue("pop");
            await sleep(600);
          } else if ((await approve.isVisible()) && (await approve.isEnabled())) {
            await click(approve);
            await tx(f, "pop");
          }
          return (await pay.isVisible()) && (await pay.isEnabled()) && !(await createCode.isVisible());
        },
        180_000,
      );
      await sleep(pausedAt ? 0 : 700);
      await click(pay);
      await tx(f, "coin");
      await cut(() => f.waitForURL(/\/o\/\d+/, { timeout: 60_000 }));
      return Number(new URL(f.url()).pathname.split("/").pop());
    };
    const late = await cut(async () => {
      await B.frame.goto(`${BASE}/s/${handle}`);
      return buy();
    });
    const lateOrder = await api<{ deadline: number }>(`/api/v1/orders/${late}`);
    console.log(`  order #${late} will run out its deadline`);

    // 04 seller page: the trust card
    await scene("04", 10, async () => {
      await transition(async () => {
        await onCamera(B.page);
        await demo("card", "blank");
        await B.page.evaluate(() => (document.querySelector("#stage-who span")!.textContent = "Ada · buyer · her phone"));
        await B.frame.goto(`${BASE}/s/${handle}`);
        await B.frame.getByTestId("seller-delivered").waitFor();
        await settle(B.frame);
      });
      await caption("04", "Buyers see the bond and the record before paying.");
      await sleep(900);
      await punch(B.frame.getByRole("region", { name: "Seller's bond and record" }).first(), 2200);
      await moveTo(B.frame.locator(`a[href$="/pay/${listingId}"]`).first());
      await sleep(800);
    });
    await readmeShot(buyer, "seller", `${BASE}/s/${handle}`, 390);
    await readmeShot(buyer, "checkout", `${BASE}/pay/${listingId}`, 390, async (p) => {
      await p.getByRole("button", { name: /Create delivery code|Approve QUSDC|^Pay / }).first().waitFor({ timeout: 60_000 });
    });

    // 05 buyer pays on her phone
    let first = 0;
    await scene("05", 24, async () => {
      await caption("05", "Ada pays Tunde directly. Part of his bond locks for her order.");
      first = await buy();
      console.log(`  order #${first}`);
      await cut(() => settle(B.frame));
      await caption("05", "Her delivery code is a QR. She shows it when the item arrives.");
      await connect(B.frame, buyer.address);
      await click(B.frame.getByRole("button", { name: "Show delivery code" }));
      await B.frame.getByTestId("delivery-code").waitFor({ timeout: 60_000 });
      cue("pop");
      await sleep(600);
      await punch(B.frame.getByTestId("delivery-code").locator("xpath=.."), 1800);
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

    // 06 rider scans and confirms with no wallet
    await scene("06", 16, async () => {
      await transition(async () => {
        await onCamera(R.page);
        await demo("card", "blank");
        if (qrPng)
          await R.page.evaluate((src) => {
            const scan = document.getElementById("scan")!;
            scan.querySelector("img")!.setAttribute("src", `data:image/png;base64,${src}`);
            scan.classList.add("on");
          }, qrPng.toString("base64"));
      });
      await caption("06", "The rider scans it with a normal camera. No wallet, no app.");
      await sleep(1800);
      cue("beep");
      await sleep(500);
      await cut(async () => {
        await R.frame.goto(riderLink);
        await R.frame.getByRole("button", { name: /Confirm delivery/ }).waitFor({ timeout: 60_000 });
        await settle(R.frame);
        await R.page.evaluate(() => document.getElementById("scan")!.classList.remove("on"));
      });
      await sleep(900);
      await moveTo(R.frame.getByText("Check this is the delivery you're holding:"));
      await sleep(1200);
      await click(R.frame.getByRole("button", { name: /Confirm delivery/ }));
      await sleep(1000);
      pause();
      await R.frame.getByText(/Delivered: order/).waitFor({ timeout: 120_000 });
      await sleep(200);
      await resume();
      cue("chime");
      cue("stamp", 0.35);
      await caption("06", "Delivered. Fides pays the gas.");
      await punch(R.frame.getByText(/Delivered: order/), 1800);
    });

    // 07 the other order passes its deadline: claim from the bond
    await scene("07", 14, async () => {
      cue("whoosh");
      await demo("card", "cut", "5 minutes later: the other order never arrived");
      await cut(async () => {
        await onCamera(B.page);
        await demo("card", "cut", "5 minutes later: the other order never arrived");
      });
      await sleep(2300);
      await cut(async () => {
        if (local) {
          await buyer.provider.send("evm_increaseTime", [5 * 60 + 1]);
          await buyer.provider.send("evm_mine", []);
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
        await settle(B.frame);
      });
      await demo("card", null);
      await caption("07", "No delivery? Ada claims it back from the bond. No arguing.");
      await sleep(1200);
      await click(B.frame.getByRole("button", { name: /^Claim / }));
      await tx(B.frame, "coin");
      await cut(() =>
        until("Claimed status", async () => (await B.frame.getByTestId("order-status").innerText()).includes("Claimed")),
      );
      await punch(B.frame.getByTestId("order-status"), 1600);
    });

    // 08 proof montage: verified contract, traction, tests, open API
    await scene("08", 15, async () => {
      await caption(null);
      await transition(async () => {
        await onCamera(desk);
        await demo("card", "blank");
        await desk.goto(local ? `${BASE}/` : `${EXPLORER}/address/${FIDES}?tab=contract`, { waitUntil: "load" });
        await desk.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
        await sleep(2000);
      });
      await caption("08", "Live on QIE mainnet. Verified contract, no admin keys.");
      await sleep(3300);
      await transition(async () => {
        await desk.goto(`${BASE}/traction`, { waitUntil: "load" });
        await desk.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
        await settle(desk);
        await sleep(1200);
      });
      await caption("08", "Real traction, team wallets counted apart.");
      await sleep(3000);
      const term = terminalText();
      if (term) {
        cue("whoosh");
        await demo("card", "terminal", term);
        await caption("08", "45 tests, incl. a 400-step invariant: open orders never exceed the bond.");
        cue("tick", 0.6);
        await sleep(3600);
      }
      const apiPath = "/api/v1/traction";
      const json = await api<unknown>(apiPath).catch(() => null);
      if (json) {
        await transition(async () => {
          await desk.goto(BASE + apiPath, { waitUntil: "load" });
          await prettyJson(desk, apiPath, json);
          await demo("card", "blank");
        });
        await caption("08", "Any app can check a seller through the open trust API.");
        await sleep(3000);
      }
    });

    // 09 QIE strip and close
    await scene("09", 12, async () => {
      await caption(null);
      cue("whoosh");
      await demo("card", "qie");
      for (let i = 0; i < 5; i++) cue("pop", 0.3 + i * 0.45);
      await sleep(11000);
    });

    pause();
    const end = timeline();
    await cdp?.send("Page.stopScreencast").catch(() => undefined);
    await Promise.all(writes);
    writeFileSync(
      path.join(OUT, "timeline.json"),
      JSON.stringify({ chain: CHAIN, end, scenes: marks, cues, zooms, frames, listingId, orders: { first, late } }, null, 2),
    );
    console.log(`recorded ${frames.length} frames, ${end.toFixed(1)} s, ${cues.length} cues, ${zooms.length} zooms`);
    for (const id of [first, late]) {
      const o = await api<{ status: string; txs: { placed?: string; closed?: string } }>(`/api/v1/orders/${id}`);
      console.log(`  order #${id} ${o.status} placed ${o.txs.placed ?? "?"} closed ${o.txs.closed ?? "?"}`);
    }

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
      for (const p of ctx.pages())
        await p.screenshot({ path: path.join(OUT, `failure-${ctx.pages().indexOf(p)}-${Date.now()}.png`) }).catch(() => undefined);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
