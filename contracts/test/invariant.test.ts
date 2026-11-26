import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";
import { hexlify, keccak256 } from "ethers";
import { DAY, FEE_BPS, MIN_PRICE, MIN_WINDOW, Q, deployFixture } from "./fixtures";

// Seeded random walk over 3 sellers and 4 buyers. Every step tries one action with valid or deliberately
// invalid inputs, predicts from the chain state whether it must succeed, then checks I1..I5 (BUILD-PLAN §5.4).
// Reproduce a failure with: SEED=<printed seed> npx hardhat test test/invariant.test.ts
const STEPS = Number(process.env.STEPS ?? 400);
const SEED = Number(process.env.SEED ?? Date.now() % 2 ** 31);

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const OPEN = 1n;

describe("invariants (seeded random walk)", () => {
  it(`holds I1..I5 for ${STEPS} steps`, async () => {
    const f = await loadFixture(deployFixture);
    const { fides, qusdc, fidesAddr, sellers, buyers, treasury, stranger } = f;
    const rand = mulberry32(SEED);
    const int = (n: number) => Math.floor(rand() * n);
    const pick = <T>(a: T[]): T => a[int(a.length)];
    const chance = (p: number) => rand() < p;
    const randBytes = (n: number) => hexlify(Uint8Array.from({ length: n }, () => int(256)));

    const everyone = [...sellers, ...buyers, treasury, stranger];
    const tracked = [...everyone.map((s) => s.address), fidesAddr];
    const codes = new Map<bigint, string>(); // orderId → code
    const log: string[] = [];

    const balances = async () => Promise.all(tracked.map((a) => qusdc.balanceOf(a)));
    const idx = (addr: string) => tracked.indexOf(addr);

    /** Sends the tx; asserts it succeeds or reverts as predicted. */
    async function attempt(label: string, send: () => Promise<{ wait: () => Promise<unknown> }>, ok: boolean) {
      log.push(`${label} ${ok ? "ok" : "revert"}`);
      if (ok) await (await send()).wait();
      else await expect(send()).to.be.reverted;
      return ok;
    }

    async function checkInvariants(expectedDelta: bigint[], before: bigint[]) {
      const n = Number(await fides.orderCount());
      const ids = Array.from({ length: n }, (_, i) => BigInt(i + 1));
      const orders = n ? await fides.getOrders(ids) : [];
      let bondSum = 0n;
      for (const s of sellers) {
        const [rec] = await fides.getSeller(s.address);
        const mine = orders.filter((o) => o.seller === s.address && o.status === OPEN);
        const lockedSum = mine.reduce((acc, o) => acc + o.amount, 0n);
        expect(rec.locked, "I1 locked = sum of open order amounts").to.equal(lockedSum);
        expect(rec.locked <= rec.bond, "I2 locked <= bond").to.equal(true);
        expect(rec.open, "I4 open counter").to.equal(BigInt(mine.length));
        bondSum += rec.bond;
      }
      expect(await qusdc.balanceOf(fidesAddr), "I3 Fides holds exactly the bonds").to.equal(bondSum);
      const after = await balances();
      after.forEach((b, i) => expect(b - before[i], `I5 balance change of ${tracked[i]}`).to.equal(expectedDelta[i]));
    }

    try {
      for (let step = 0; step < STEPS; step++) {
        const before = await balances();
        const delta = tracked.map(() => 0n);
        const move = (addr: string, amount: bigint) => (delta[idx(addr)] += amount);
        const listingCount = Number(await fides.listingCount());
        const orderCount = Number(await fides.orderCount());
        const action = int(10);

        if (action === 0) {
          const s = pick(sellers);
          const a = chance(0.1) ? 0n : Q(1 + int(60));
          if (await attempt(`deposit ${a}`, () => fides.connect(s).deposit(a), a > 0n)) {
            move(s.address, -a);
            move(fidesAddr, a);
          }
        } else if (action === 1) {
          const s = pick(sellers);
          const [, free] = await fides.getSeller(s.address);
          const a = chance(0.25) ? free + 1n + BigInt(int(1000)) : free === 0n ? 0n : 1n + BigInt(int(Number(free)));
          if (await attempt(`withdraw ${a}/${free}`, () => fides.connect(s).withdraw(a), a > 0n && a <= free)) {
            move(s.address, a);
            move(fidesAddr, -a);
          }
        } else if (action === 2) {
          const s = pick(sellers);
          const bad = chance(0.15);
          const price = bad && chance(0.5) ? MIN_PRICE - 1n - BigInt(int(Number(MIN_PRICE))) : MIN_PRICE + BigInt(int(Number(Q(30))));
          const window = bad && price > 0n ? MIN_WINDOW - 1n : MIN_WINDOW + BigInt(int(Number(2n * DAY)));
          await attempt(`createListing ${price}`, () => fides.connect(s).createListing(price, window, `item ${step}`, ""), !bad);
        } else if (action === 3 && listingCount > 0) {
          const id = 1 + int(listingCount);
          const l = await fides.getListing(id);
          const byOwner = !chance(0.15);
          const caller = byOwner ? sellers.find((s) => s.address === l.seller)! : stranger;
          await attempt(
            `updateListing #${id}`,
            () => fides.connect(caller).updateListing(id, l.price, l.deliveryWindow, chance(0.7)),
            byOwner,
          );
        } else if ((action === 4 || action === 5) && listingCount > 0) {
          const b = pick(buyers);
          const id = 1 + int(listingCount);
          const l = await fides.getListing(id);
          const [, free] = await fides.getSeller(l.seller);
          const wrongTerms = chance(0.1);
          const price = wrongTerms ? l.price + 1n : l.price;
          const reused = codes.size > 0 && chance(0.05);
          const code = reused ? pick([...codes.values()]) : randBytes(10);
          const ok = l.active && !wrongTerms && !reused && free >= l.price;
          const placed = await attempt(
            `placeOrder L${id} ${l.price} free ${free}`,
            () => fides.connect(b).placeOrder(id, price, l.deliveryWindow, randBytes(32), keccak256(code)),
            ok,
          );
          if (placed) {
            codes.set(BigInt(orderCount + 1), code);
            const fee = (l.price * FEE_BPS) / 10_000n;
            move(b.address, -l.price);
            move(l.seller, l.price - fee);
            move(treasury.address, fee);
          }
        } else if (action === 6 && orderCount > 0) {
          const id = BigInt(1 + int(orderCount));
          const [o] = await fides.getOrders([id]);
          const wrong = chance(0.2);
          const code = wrong ? randBytes(10) : codes.get(id)!;
          await attempt(`deliver #${id}`, () => fides.connect(pick(everyone)).confirmDelivery(id, code), o.status === OPEN && !wrong);
        } else if (action === 7 && orderCount > 0) {
          const id = BigInt(1 + int(orderCount));
          const [o] = await fides.getOrders([id]);
          const byBuyer = !chance(0.2);
          const caller = byBuyer ? buyers.find((b) => b.address === o.buyer)! : stranger;
          await attempt(`receive #${id}`, () => fides.connect(caller).confirmReceived(id), byBuyer && o.status === OPEN);
        } else if (action === 8 && orderCount > 0) {
          const id = BigInt(1 + int(orderCount));
          const [o] = await fides.getOrders([id]);
          if (chance(0.6) && o.status === OPEN && BigInt(await time.latest()) <= o.deadline) await time.increaseTo(o.deadline + 1n);
          const ts = BigInt(await time.latest()) + 1n;
          await time.setNextBlockTimestamp(ts);
          const byBuyer = !chance(0.15);
          const caller = byBuyer ? buyers.find((b) => b.address === o.buyer)! : stranger;
          const ok = byBuyer && o.status === OPEN && ts > o.deadline;
          if (await attempt(`claim #${id}`, () => fides.connect(caller).claim(id), ok)) {
            move(o.buyer, o.amount);
            move(fidesAddr, -o.amount);
          }
        } else if (action === 9 && orderCount > 0) {
          const id = BigInt(1 + int(orderCount));
          const [o] = await fides.getOrders([id]);
          const bySeller = !chance(0.2);
          const caller = bySeller ? sellers.find((s) => s.address === o.seller)! : pick(buyers);
          if (await attempt(`refund #${id}`, () => fides.connect(caller).refund(id), bySeller && o.status === OPEN)) {
            move(o.buyer, o.amount);
            move(fidesAddr, -o.amount);
          }
        } else {
          const by = 1n + BigInt(int(Number(DAY)));
          log.push(`warp ${by}s`);
          await time.increase(by);
        }

        await checkInvariants(delta, before);
      }
    } catch (error) {
      console.error(`\n  invariant run failed. SEED=${SEED} STEPS=${STEPS}\n  last steps:\n    ${log.slice(-10).join("\n    ")}\n`);
      throw error;
    }

    const recs = await Promise.all(sellers.map(async (s) => (await fides.getSeller(s.address))[0]));
    const sum = (k: "delivered" | "claimed" | "refunded") => recs.reduce((a, r) => a + r[k], 0n);
    console.log(`    seed ${SEED}: ${await fides.orderCount()} orders, ${sum("delivered")} delivered, ${sum("claimed")} claimed, ${sum("refunded")} refunded`);
  }).timeout(20 * 60_000); // slow under `hardhat coverage`
});
