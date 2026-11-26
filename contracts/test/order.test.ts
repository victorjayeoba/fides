import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";
import { DAY, Q, listedFixture, newCode } from "./fixtures";

describe("orders", () => {
  it("the seller gets price minus 1 %, the treasury 1 %, and nothing stays in Fides", async () => {
    const { fides, qusdc, s1, b1, treasury, fidesAddr, listingId, price, window } = await loadFixture(listedFixture);
    const c = newCode();
    await expect(fides.connect(b1).placeOrder(listingId, price, window, c.salt, c.codeHash)).to.changeTokenBalances(
      qusdc,
      [b1.address, s1.address, treasury.address, fidesAddr],
      [-price, Q("9.9"), Q("0.1"), 0],
    );
  });

  it("emits OrderPlaced, stores the order and updates the seller's record", async () => {
    const { fides, s1, b1, listingId, price, window } = await loadFixture(listedFixture);
    const c = newCode();
    const at = BigInt(await time.latest()) + 100n;
    await time.setNextBlockTimestamp(at);
    const tx = fides.connect(b1).placeOrder(listingId, price, window, c.salt, c.codeHash);
    await expect(tx)
      .to.emit(fides, "OrderPlaced")
      .withArgs(1, listingId, b1.address, s1.address, price, Q("0.1"), at + window);
    const receipt = await (await tx).wait();
    const [o] = await fides.getOrders([1]);
    expect(o.buyer).to.equal(b1.address);
    expect(o.seller).to.equal(s1.address);
    expect(o.amount).to.equal(price);
    expect(o.listingId).to.equal(listingId);
    expect(o.placedAt).to.equal(at);
    expect(o.deadline).to.equal(at + window);
    expect(o.status).to.equal(1); // Open
    expect(o.placedBlock).to.equal(receipt!.blockNumber);
    expect(o.closedBlock).to.equal(0);
    expect(o.salt).to.equal(c.salt);
    expect(o.codeHash).to.equal(c.codeHash);
    const [s, free] = await fides.getSeller(s1.address);
    expect(s.locked).to.equal(price);
    expect(s.open).to.equal(1);
    expect(s.volume).to.equal(price);
    expect(free).to.equal(Q(90));
    expect(await fides.orderCount()).to.equal(1);
  });

  it("placeOrder returns the new order ID", async () => {
    const { fides, b1, listingId, price, window } = await loadFixture(listedFixture);
    const c = newCode();
    expect(await fides.connect(b1).placeOrder.staticCall(listingId, price, window, c.salt, c.codeHash)).to.equal(1);
  });

  it("rounds the fee down", async () => {
    const { fides, qusdc, s1, b1, treasury } = await loadFixture(listedFixture);
    await fides.connect(s1).createListing(150_099, DAY, "Sticker", ""); // fee 1500.99 → 1500
    const c = newCode();
    await expect(fides.connect(b1).placeOrder(2, 150_099, DAY, c.salt, c.codeHash)).to.changeTokenBalances(
      qusdc,
      [b1.address, s1.address, treasury.address],
      [-150_099, 148_599, 1500],
    );
  });

  it("with a 0 % fee the seller gets everything and the treasury transfer is skipped", async () => {
    const { qusdc, s1, b1, treasury } = await loadFixture(listedFixture);
    const free = await (await ethers.getContractFactory("Fides")).deploy(await qusdc.getAddress(), treasury.address, 0);
    await qusdc.connect(s1).approve(await free.getAddress(), ethers.MaxUint256);
    await qusdc.connect(b1).approve(await free.getAddress(), ethers.MaxUint256);
    await free.connect(s1).deposit(Q(10));
    await free.connect(s1).createListing(Q(1), DAY, "Free fee", "");
    const c = newCode();
    await expect(free.connect(b1).placeOrder(1, Q(1), DAY, c.salt, c.codeHash)).to.changeTokenBalances(
      qusdc,
      [b1.address, s1.address, treasury.address],
      [-Q(1), Q(1), 0],
    );
  });

  it("a code hash can back only one order, even after that order is delivered", async () => {
    const { fides, s1, b1, b2, listingId, price, window } = await loadFixture(listedFixture);
    const c = newCode();
    await fides.connect(b1).placeOrder(listingId, price, window, c.salt, c.codeHash);
    // a retried checkout (same buyer) or anyone else reusing the hash
    await expect(fides.connect(b1).placeOrder(listingId, price, window, c.salt, c.codeHash)).to.be.revertedWithCustomError(
      fides,
      "CodeUsed",
    );
    await fides.connect(s1).confirmDelivery(1, c.code);
    await expect(fides.connect(b2).placeOrder(listingId, price, window, newCode().salt, c.codeHash)).to.be.revertedWithCustomError(
      fides,
      "CodeUsed",
    );
  });

  it("TermsChanged when the price or window doesn't match the listing", async () => {
    const { fides, s1, b1, listingId, price, window } = await loadFixture(listedFixture);
    const c = newCode();
    await expect(fides.connect(b1).placeOrder(listingId, price - 1n, window, c.salt, c.codeHash)).to.be.revertedWithCustomError(
      fides,
      "TermsChanged",
    );
    await expect(fides.connect(b1).placeOrder(listingId, price, window + 1n, c.salt, c.codeHash)).to.be.revertedWithCustomError(
      fides,
      "TermsChanged",
    );
    // the seller raises the price while the buyer's tx is pending
    await fides.connect(s1).updateListing(listingId, price * 2n, window, true);
    await expect(fides.connect(b1).placeOrder(listingId, price, window, c.salt, c.codeHash)).to.be.revertedWithCustomError(
      fides,
      "TermsChanged",
    );
  });

  it("rejects unknown listings, own listings and a zero codeHash", async () => {
    const { fides, s1, b1, listingId, price, window } = await loadFixture(listedFixture);
    const c = newCode();
    await expect(fides.connect(b1).placeOrder(0, price, window, c.salt, c.codeHash)).to.be.revertedWithCustomError(fides, "UnknownListing");
    await expect(fides.connect(b1).placeOrder(5, price, window, c.salt, c.codeHash)).to.be.revertedWithCustomError(fides, "UnknownListing");
    await expect(fides.connect(s1).placeOrder(listingId, price, window, c.salt, c.codeHash)).to.be.revertedWithCustomError(fides, "OwnListing");
    await expect(fides.connect(b1).placeOrder(listingId, price, window, c.salt, ethers.ZeroHash)).to.be.revertedWithCustomError(
      fides,
      "BadCodeHash",
    );
  });

  it("NotCovered exactly at the edge: free = price - 1 fails, free = price works", async () => {
    const { fides, s2, b1, b2 } = await loadFixture(listedFixture);
    const price = Q(10);
    await fides.connect(s2).createListing(price, DAY, "Watch", "");
    await fides.connect(s2).deposit(price - 1n);
    const c = newCode();
    await expect(fides.connect(b1).placeOrder(2, price, DAY, c.salt, c.codeHash))
      .to.be.revertedWithCustomError(fides, "NotCovered")
      .withArgs(price - 1n, price);
    await fides.connect(s2).deposit(1);
    await fides.connect(b1).placeOrder(2, price, DAY, c.salt, c.codeHash);
    // the bond is now fully locked: the next order isn't covered
    const d = newCode();
    await expect(fides.connect(b2).placeOrder(2, price, DAY, d.salt, d.codeHash))
      .to.be.revertedWithCustomError(fides, "NotCovered")
      .withArgs(0, price);
  });

  it("indexes orders per seller and per buyer, newest first, with pagination", async () => {
    const { fides, s1, s2, b1, b2, price, window } = await loadFixture(listedFixture);
    await fides.connect(s2).deposit(Q(100));
    await fides.connect(s2).createListing(Q(1), DAY, "Cap", "");
    const place = async (buyer: typeof b1, listing: bigint, p: bigint, w: bigint) => {
      const c = newCode();
      await fides.connect(buyer).placeOrder(listing, p, w, c.salt, c.codeHash);
    };
    await place(b1, 1n, price, window); // #1 s1 b1
    await place(b2, 2n, Q(1), DAY); // #2 s2 b2
    await place(b1, 2n, Q(1), DAY); // #3 s2 b1
    await place(b2, 1n, price, window); // #4 s1 b2
    await place(b1, 1n, price, window); // #5 s1 b1

    let [ids, total] = await fides.ordersOfSeller(s1.address, 0, 10);
    expect(ids).to.deep.equal([5n, 4n, 1n]);
    expect(total).to.equal(3);
    [ids, total] = await fides.ordersOfSeller(s1.address, 1, 1);
    expect(ids).to.deep.equal([4n]);
    expect(total).to.equal(3);
    [ids] = await fides.ordersOfSeller(s1.address, 2, 5);
    expect(ids).to.deep.equal([1n]);
    [ids, total] = await fides.ordersOfSeller(s1.address, 3, 5);
    expect(ids).to.deep.equal([]);
    expect(total).to.equal(3);
    [ids] = await fides.ordersOfSeller(s1.address, 0, 0);
    expect(ids).to.deep.equal([]);

    [ids, total] = await fides.ordersOfBuyer(b1.address, 0, 2);
    expect(ids).to.deep.equal([5n, 3n]);
    expect(total).to.equal(3);
    [ids, total] = await fides.ordersOfBuyer(b2.address, 0, 50);
    expect(ids).to.deep.equal([4n, 2n]);
    expect(total).to.equal(2);
    [ids, total] = await fides.ordersOfBuyer(s1.address, 0, 50);
    expect(ids).to.deep.equal([]);
    expect(total).to.equal(0);
    expect(await fides.orderCount()).to.equal(5);
  });

  it("getOrders reads a batch; unknown IDs come back empty", async () => {
    const { fides, b1, listingId, price, window } = await loadFixture(listedFixture);
    const c = newCode();
    await fides.connect(b1).placeOrder(listingId, price, window, c.salt, c.codeHash);
    const os = await fides.getOrders([1, 0, 42]);
    expect(os.length).to.equal(3);
    expect(os[0].buyer).to.equal(b1.address);
    expect(os[1].status).to.equal(0);
    expect(os[2].status).to.equal(0);
  });
});
