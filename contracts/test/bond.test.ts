import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";
import { Q, deployFixture, listedFixture, newCode } from "./fixtures";

describe("bond", () => {
  it("deposit sets since once, adds to the bond and emits", async () => {
    const { fides, qusdc, s1, fidesAddr } = await loadFixture(deployFixture);
    const tx = fides.connect(s1).deposit(Q(50));
    await expect(tx).to.emit(fides, "BondDeposited").withArgs(s1.address, Q(50), Q(50));
    await expect(tx).to.changeTokenBalances(qusdc, [s1.address, fidesAddr], [-Q(50), Q(50)]);
    const since = BigInt(await time.latest());
    await time.increase(1000);
    await expect(fides.connect(s1).deposit(Q(25))).to.emit(fides, "BondDeposited").withArgs(s1.address, Q(25), Q(75));
    const [s, free] = await fides.getSeller(s1.address);
    expect(s.bond).to.equal(Q(75));
    expect(s.since).to.equal(since);
    expect(free).to.equal(Q(75));
  });

  it("deposit of 0 reverts", async () => {
    const { fides, s1 } = await loadFixture(deployFixture);
    await expect(fides.connect(s1).deposit(0)).to.be.revertedWithCustomError(fides, "ZeroAmount");
  });

  it("withdraw up to the free bond works", async () => {
    const { fides, qusdc, s1, fidesAddr } = await loadFixture(deployFixture);
    await fides.connect(s1).deposit(Q(50));
    const tx = fides.connect(s1).withdraw(Q(50));
    await expect(tx).to.emit(fides, "BondWithdrawn").withArgs(s1.address, Q(50), 0);
    await expect(tx).to.changeTokenBalances(qusdc, [s1.address, fidesAddr], [Q(50), -Q(50)]);
    const [s] = await fides.getSeller(s1.address);
    expect(s.bond).to.equal(0);
    expect(s.since).to.not.equal(0); // the record keeps "selling since"
  });

  it("withdraw of 0 reverts", async () => {
    const { fides, s1 } = await loadFixture(deployFixture);
    await expect(fides.connect(s1).withdraw(0)).to.be.revertedWithCustomError(fides, "ZeroAmount");
  });

  it("withdraw above the free bond reverts ExceedsFree with the free amount", async () => {
    const { fides, s1, s2 } = await loadFixture(deployFixture);
    await fides.connect(s1).deposit(Q(50));
    await expect(fides.connect(s1).withdraw(Q(50) + 1n))
      .to.be.revertedWithCustomError(fides, "ExceedsFree")
      .withArgs(Q(50));
    await expect(fides.connect(s2).withdraw(1)).to.be.revertedWithCustomError(fides, "ExceedsFree").withArgs(0);
  });

  it("withdraw while orders are open is limited to the free part", async () => {
    const { fides, s1, b1, listingId, price, window } = await loadFixture(listedFixture);
    const c = newCode();
    await fides.connect(b1).placeOrder(listingId, price, window, c.salt, c.codeHash);
    const [s, free] = await fides.getSeller(s1.address);
    expect(s.locked).to.equal(price);
    expect(free).to.equal(Q(90));
    await expect(fides.connect(s1).withdraw(Q(90) + 1n))
      .to.be.revertedWithCustomError(fides, "ExceedsFree")
      .withArgs(Q(90));
    await fides.connect(s1).withdraw(Q(90));
    const [after, free2] = await fides.getSeller(s1.address);
    expect(after.bond).to.equal(price);
    expect(free2).to.equal(0);
  });

  it("setProfile stores the JSON, emits, and caps it at 500 bytes", async () => {
    const { fides, s1 } = await loadFixture(deployFixture);
    const json = JSON.stringify({ about: "Sneakers", city: "Lagos" });
    await expect(fides.connect(s1).setProfile(json)).to.emit(fides, "ProfileSet").withArgs(s1.address, json);
    expect((await fides.getSeller(s1.address))[2]).to.equal(json);
    await fides.connect(s1).setProfile("x".repeat(500));
    await expect(fides.connect(s1).setProfile("x".repeat(501))).to.be.revertedWithCustomError(fides, "TextTooLong");
    await fides.connect(s1).setProfile("");
    expect((await fides.getSeller(s1.address))[2]).to.equal("");
  });

  it("the constructor rejects a fee above 2 %", async () => {
    const [a] = await ethers.getSigners();
    const F = await ethers.getContractFactory("Fides");
    await expect(F.deploy(a.address, a.address, 201)).to.be.revertedWithCustomError(F, "FeeTooHigh");
    const ok = await F.deploy(a.address, a.address, 200);
    expect(await ok.feeBps()).to.equal(200);
    expect(await ok.treasury()).to.equal(a.address);
    expect(await ok.qusdc()).to.equal(a.address);
  });
});
