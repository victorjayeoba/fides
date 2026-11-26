import { expect } from "chai";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";
import { Wallet, dataSlice, keccak256, solidityPackedKeccak256, toUtf8Bytes } from "ethers";
import { listedFixture } from "./fixtures";

// Shared test vector. The same constants are asserted in web/lib/code.test.ts, so the browser's code
// derivation and the contract's check can never drift apart (BUILD-PLAN §6).
export const VECTOR = {
  privateKey: "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80", // Hardhat #0, public
  salt: "0x6d81c31fa69826a64fab69cee1a91b3f3256f47557c324d392cabbc0c6d56b48", // keccak256("fides test vector")
  signature:
    "0x269d9477664c22a2e5af12a319cebcdb9a00664981be6178e1dead06db5cbf7905d47846a927db8661b57a4495930d8461ad1fb3710d8639162a0b93bf9cf6511c",
  code: "0xddd86fb0464ee6778937",
  display: "VQC6-ZC26-9VK7-F29Q",
  codeHash: "0xb58a2162f347185241ae09f0fdb676b61ab0c7544e9e92ba4cd0266634d0a4c1",
};

const message = (salt: string) =>
  `Fides delivery code\n\nOrder key: ${salt}\n\nSigning is free and moves no money. Keep this code private until you have checked your item.\n\nIf any site other than Fides checkout or your own Fides order page asks you to sign this, it is trying to steal your order.`;

const crockford = (code: string) => {
  const A = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const n = BigInt(code);
  let s = "";
  for (let i = 15; i >= 0; i--) s += A[Number((n >> BigInt(5 * i)) & 31n)];
  return s.match(/.{4}/g)!.join("-");
};

describe("code vector", () => {
  it("signature → code → display → codeHash", async () => {
    expect(keccak256(toUtf8Bytes("fides test vector"))).to.equal(VECTOR.salt);
    const sig = await new Wallet(VECTOR.privateKey).signMessage(message(VECTOR.salt));
    expect(sig).to.equal(VECTOR.signature);
    expect(dataSlice(keccak256(sig), 0, 10)).to.equal(VECTOR.code);
    expect(crockford(VECTOR.code)).to.equal(VECTOR.display);
    expect(keccak256(VECTOR.code)).to.equal(VECTOR.codeHash);
    expect(solidityPackedKeccak256(["bytes10"], [VECTOR.code])).to.equal(VECTOR.codeHash);
  });

  it("the contract accepts the vector's code against its codeHash", async () => {
    const { fides, s1, b1, listingId, price, window } = await loadFixture(listedFixture);
    await fides.connect(b1).placeOrder(listingId, price, window, VECTOR.salt, VECTOR.codeHash);
    await expect(fides.connect(s1).confirmDelivery(1, VECTOR.code)).to.emit(fides, "OrderDelivered");
  });
});
