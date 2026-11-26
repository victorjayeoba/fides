import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { hexlify, keccak256, parseUnits, randomBytes } from "ethers";

export const FEE_BPS = 100n;
export const MIN_PRICE = 100_000n; // 0.10 QUSDC
export const MIN_WINDOW = 300n;
export const MAX_WINDOW = 60n * 86_400n;
export const DAY = 86_400n;
export const Q = (n: number | string) => parseUnits(String(n), 6);

/** A fresh delivery code (bytes10) and its hash, the way the buyer's browser makes one. */
export function newCode() {
  const code = hexlify(randomBytes(10));
  return { code, codeHash: keccak256(code), salt: hexlify(randomBytes(32)) };
}

export async function deployFixture() {
  const [deployer, treasury, s1, s2, s3, b1, b2, b3, b4, stranger] = await ethers.getSigners();
  const qusdc = await (await ethers.getContractFactory("MockQUSDC")).deploy();
  const fides = await (await ethers.getContractFactory("Fides")).deploy(await qusdc.getAddress(), treasury.address, FEE_BPS);
  const fidesAddr = await fides.getAddress();
  const sellers = [s1, s2, s3];
  const buyers = [b1, b2, b3, b4];
  for (const who of [...sellers, ...buyers, stranger]) {
    await qusdc.mint(who.address, Q(10_000));
    await qusdc.connect(who).approve(fidesAddr, ethers.MaxUint256);
  }
  return { deployer, treasury, s1, s2, s3, b1, b2, b3, b4, stranger, sellers, buyers, qusdc, fides, fidesAddr };
}

/** s1 bonded with 100 QUSDC and one active listing #1: 10 QUSDC, 1-day window. */
export async function listedFixture() {
  const f = await deployFixture();
  await f.fides.connect(f.s1).deposit(Q(100));
  await f.fides.connect(f.s1).createListing(Q(10), DAY, "Sneakers", "https://example.com/s.jpg");
  return { ...f, listingId: 1n, price: Q(10), window: DAY };
}

/** listedFixture plus order #1 from b1, still Open. */
export async function orderedFixture() {
  const f = await listedFixture();
  const c = newCode();
  await f.fides.connect(f.b1).placeOrder(f.listingId, f.price, f.window, c.salt, c.codeHash);
  const deadline = BigInt(await time.latest()) + f.window;
  return { ...f, ...c, orderId: 1n, deadline };
}
