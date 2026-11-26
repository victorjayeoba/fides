import { expect } from "chai";
import { loadFixture, mine, time } from "@nomicfoundation/hardhat-network-helpers";
import { newCode, orderedFixture } from "./fixtures";

describe("delivery", () => {
  it("the right code delivers, unlocks the bond and moves no money", async () => {
    const { fides, qusdc, s1, b1, fidesAddr, orderId, code, price } = await loadFixture(orderedFixture);
    await mine(3);
    const tx = fides.connect(s1).confirmDelivery(orderId, code);
    await expect(tx).to.emit(fides, "OrderDelivered").withArgs(orderId, s1.address, s1.address);
    await expect(tx).to.changeTokenBalances(qusdc, [s1.address, b1.address, fidesAddr], [0, 0, 0]);
    const receipt = await (await tx).wait();
    const [o] = await fides.getOrders([orderId]);
    expect(o.status).to.equal(2); // Delivered
    expect(o.closedBlock).to.equal(receipt!.blockNumber);
    const [s, free] = await fides.getSeller(s1.address);
    expect(s.locked).to.equal(0);
    expect(s.open).to.equal(0);
    expect(s.delivered).to.equal(1);
    expect(s.bond).to.equal(free);
    expect(s.volume).to.equal(price);
  });

  it("a wrong code reverts", async () => {
    const { fides, s1, orderId } = await loadFixture(orderedFixture);
    await expect(fides.connect(s1).confirmDelivery(orderId, newCode().code)).to.be.revertedWithCustomError(fides, "WrongCode");
  });

  it("a stranger holding the code can submit it (the rider/relayer path)", async () => {
    const { fides, s1, stranger, orderId, code } = await loadFixture(orderedFixture);
    await expect(fides.connect(stranger).confirmDelivery(orderId, code))
      .to.emit(fides, "OrderDelivered")
      .withArgs(orderId, s1.address, stranger.address);
  });

  it("a second delivery reverts NotOpen", async () => {
    const { fides, s1, orderId, code } = await loadFixture(orderedFixture);
    await fides.connect(s1).confirmDelivery(orderId, code);
    await expect(fides.connect(s1).confirmDelivery(orderId, code)).to.be.revertedWithCustomError(fides, "NotOpen");
  });

  it("unknown orders revert UnknownOrder", async () => {
    const { fides, s1, b1, code } = await loadFixture(orderedFixture);
    await expect(fides.connect(s1).confirmDelivery(0, code)).to.be.revertedWithCustomError(fides, "UnknownOrder");
    await expect(fides.connect(s1).confirmDelivery(2, code)).to.be.revertedWithCustomError(fides, "UnknownOrder");
    await expect(fides.connect(b1).confirmReceived(2)).to.be.revertedWithCustomError(fides, "UnknownOrder");
  });

  it("confirmReceived is buyer only and has the same effect as a delivery", async () => {
    const { fides, s1, b1, b2, orderId } = await loadFixture(orderedFixture);
    await expect(fides.connect(b2).confirmReceived(orderId)).to.be.revertedWithCustomError(fides, "NotBuyer");
    await expect(fides.connect(s1).confirmReceived(orderId)).to.be.revertedWithCustomError(fides, "NotBuyer");
    await expect(fides.connect(b1).confirmReceived(orderId))
      .to.emit(fides, "OrderDelivered")
      .withArgs(orderId, s1.address, b1.address);
    const [s] = await fides.getSeller(s1.address);
    expect(s.delivered).to.equal(1);
    expect(s.locked).to.equal(0);
    await expect(fides.connect(b1).confirmReceived(orderId)).to.be.revertedWithCustomError(fides, "NotOpen");
  });

  it("a delivery after the deadline still works until the buyer claims", async () => {
    const { fides, s1, orderId, code, deadline } = await loadFixture(orderedFixture);
    await time.increaseTo(deadline + 3600n);
    await fides.connect(s1).confirmDelivery(orderId, code);
    expect((await fides.getOrders([orderId]))[0].status).to.equal(2);
  });
});
