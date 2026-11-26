import { expect } from "chai";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";
import { Q, orderedFixture } from "./fixtures";

describe("claim and refund", () => {
  it("claim before (or at) the deadline reverts TooEarly with the deadline", async () => {
    const { fides, b1, orderId, deadline } = await loadFixture(orderedFixture);
    await expect(fides.connect(b1).claim(orderId)).to.be.revertedWithCustomError(fides, "TooEarly").withArgs(deadline);
    await time.setNextBlockTimestamp(deadline);
    await expect(fides.connect(b1).claim(orderId)).to.be.revertedWithCustomError(fides, "TooEarly").withArgs(deadline);
  });

  it("claim after the deadline pays the buyer the full amount from the bond", async () => {
    const { fides, qusdc, s1, b1, fidesAddr, orderId, deadline, price } = await loadFixture(orderedFixture);
    await time.increaseTo(deadline);
    const tx = fides.connect(b1).claim(orderId);
    await expect(tx).to.emit(fides, "OrderClaimed").withArgs(orderId, s1.address, b1.address, price);
    await expect(tx).to.changeTokenBalances(qusdc, [b1.address, s1.address, fidesAddr], [price, 0, -price]);
    const receipt = await (await tx).wait();
    const [s, free] = await fides.getSeller(s1.address);
    expect(s.bond).to.equal(Q(90));
    expect(s.locked).to.equal(0);
    expect(free).to.equal(Q(90));
    expect(s.open).to.equal(0);
    expect(s.claimed).to.equal(1);
    expect(s.delivered).to.equal(0);
    const [o] = await fides.getOrders([orderId]);
    expect(o.status).to.equal(3); // Claimed
    expect(o.closedBlock).to.equal(receipt!.blockNumber);
  });

  it("no double claim, no claim by others, no delivery after a claim", async () => {
    const { fides, s1, b2, b1, orderId, deadline, code } = await loadFixture(orderedFixture);
    await time.increaseTo(deadline + 1n);
    await expect(fides.connect(b2).claim(orderId)).to.be.revertedWithCustomError(fides, "NotBuyer");
    await expect(fides.connect(s1).claim(orderId)).to.be.revertedWithCustomError(fides, "NotBuyer");
    await fides.connect(b1).claim(orderId);
    await expect(fides.connect(b1).claim(orderId)).to.be.revertedWithCustomError(fides, "NotOpen");
    await expect(fides.connect(s1).confirmDelivery(orderId, code)).to.be.revertedWithCustomError(fides, "NotOpen");
    await expect(fides.connect(b1).confirmReceived(orderId)).to.be.revertedWithCustomError(fides, "NotOpen");
    await expect(fides.connect(s1).refund(orderId)).to.be.revertedWithCustomError(fides, "NotOpen");
  });

  it("claim after a delivery reverts NotOpen; unknown orders revert UnknownOrder", async () => {
    const { fides, s1, b1, orderId, deadline, code } = await loadFixture(orderedFixture);
    await fides.connect(s1).confirmDelivery(orderId, code);
    await time.increaseTo(deadline + 1n);
    await expect(fides.connect(b1).claim(orderId)).to.be.revertedWithCustomError(fides, "NotOpen");
    await expect(fides.connect(b1).claim(9)).to.be.revertedWithCustomError(fides, "UnknownOrder");
    await expect(fides.connect(s1).refund(9)).to.be.revertedWithCustomError(fides, "UnknownOrder");
  });

  it("refund by the seller pays the buyer at once and counts as refunded", async () => {
    const { fides, qusdc, s1, b1, fidesAddr, orderId, price } = await loadFixture(orderedFixture);
    const tx = fides.connect(s1).refund(orderId);
    await expect(tx).to.emit(fides, "OrderRefunded").withArgs(orderId, s1.address, b1.address, price);
    await expect(tx).to.changeTokenBalances(qusdc, [b1.address, s1.address, fidesAddr], [price, 0, -price]);
    const [s] = await fides.getSeller(s1.address);
    expect(s.bond).to.equal(Q(90));
    expect(s.locked).to.equal(0);
    expect(s.open).to.equal(0);
    expect(s.refunded).to.equal(1);
    expect(s.claimed).to.equal(0);
    expect((await fides.getOrders([orderId]))[0].status).to.equal(4); // Refunded
  });

  it("refund by anyone but the seller reverts", async () => {
    const { fides, b1, stranger, orderId } = await loadFixture(orderedFixture);
    await expect(fides.connect(b1).refund(orderId)).to.be.revertedWithCustomError(fides, "NotSeller");
    await expect(fides.connect(stranger).refund(orderId)).to.be.revertedWithCustomError(fides, "NotSeller");
  });
});
