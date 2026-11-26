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
    "0x99e7b09c29a7eef19f8981e9f686dbb08dd0f989ff8185f72406a36696225fe054c2b2a4f62e35ec4b835450d01053fa4b4f0ca5a3bf6bf6110c66e8e4204a5e1c",
  code: "0x3ecebec0ef366cda2675",
  display: "7V7B-XG7F-6SPD-M9KN",
  codeHash: "0x24576afb92b6adc1ef87d8be36c1ffbb2f97e03c17f6353b4a4ad3de821202b2",
};

const message = (salt: string) =>
  `Fides delivery code\n\nOrder key: ${salt}\n\nSigning is free and moves no money. Keep this code private until you have checked your item.`;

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
