import { expect } from "chai";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";
import { DAY, MAX_WINDOW, MIN_PRICE, MIN_WINDOW, Q, deployFixture, listedFixture, newCode } from "./fixtures";

describe("listings", () => {
  it("create emits, stores the listing active, and IDs start at 1", async () => {
    const { fides, s1 } = await loadFixture(deployFixture);
    expect(await fides.listingCount()).to.equal(0);
    await expect(fides.connect(s1).createListing(Q(10), DAY, "Sneakers", "https://x.test/a.jpg"))
      .to.emit(fides, "ListingCreated")
      .withArgs(1, s1.address, Q(10), DAY, "Sneakers", "https://x.test/a.jpg");
    const l = await fides.getListing(1);
    expect(l.seller).to.equal(s1.address);
    expect(l.price).to.equal(Q(10));
    expect(l.deliveryWindow).to.equal(DAY);
    expect(l.active).to.equal(true);
    expect(l.title).to.equal("Sneakers");
    expect(l.media).to.equal("https://x.test/a.jpg");
    expect(await fides.listingCount()).to.equal(1);
  });

  it("an unknown listing reads as empty", async () => {
    const { fides } = await loadFixture(deployFixture);
    expect((await fides.getListing(0)).seller).to.equal("0x" + "00".repeat(20));
    expect((await fides.getListing(7)).seller).to.equal("0x" + "00".repeat(20));
  });

  it("rejects a price below 0.10 QUSDC, accepts exactly 0.10", async () => {
    const { fides, s1 } = await loadFixture(deployFixture);
    await expect(fides.connect(s1).createListing(0, DAY, "A", "")).to.be.revertedWithCustomError(fides, "BadPrice");
    await expect(fides.connect(s1).createListing(MIN_PRICE - 1n, DAY, "A", "")).to.be.revertedWithCustomError(fides, "BadPrice");
    await fides.connect(s1).createListing(MIN_PRICE, DAY, "A", "");
    expect(await fides.MIN_PRICE()).to.equal(MIN_PRICE);
  });

  it("rejects a window outside 5 minutes .. 60 days, accepts the edges", async () => {
    const { fides, s1 } = await loadFixture(deployFixture);
    await expect(fides.connect(s1).createListing(MIN_PRICE, MIN_WINDOW - 1n, "A", "")).to.be.revertedWithCustomError(fides, "BadWindow");
    await expect(fides.connect(s1).createListing(MIN_PRICE, MAX_WINDOW + 1n, "A", "")).to.be.revertedWithCustomError(fides, "BadWindow");
    await fides.connect(s1).createListing(MIN_PRICE, MIN_WINDOW, "A", "");
    await fides.connect(s1).createListing(MIN_PRICE, MAX_WINDOW, "A", "");
  });

  it("title must be 1..80 bytes and media at most 200 bytes", async () => {
    const { fides, s1 } = await loadFixture(deployFixture);
    await expect(fides.connect(s1).createListing(MIN_PRICE, DAY, "", "")).to.be.revertedWithCustomError(fides, "TextTooLong");
    await expect(fides.connect(s1).createListing(MIN_PRICE, DAY, "x".repeat(81), "")).to.be.revertedWithCustomError(fides, "TextTooLong");
    await expect(fides.connect(s1).createListing(MIN_PRICE, DAY, "ok", "m".repeat(201))).to.be.revertedWithCustomError(fides, "TextTooLong");
    // bytes, not characters: 27 three-byte characters = 81 bytes
    await expect(fides.connect(s1).createListing(MIN_PRICE, DAY, "€".repeat(27), "")).to.be.revertedWithCustomError(fides, "TextTooLong");
    await fides.connect(s1).createListing(MIN_PRICE, DAY, "x".repeat(80), "m".repeat(200));
  });

  it("a seller doesn't need a bond to list", async () => {
    const { fides, s2 } = await loadFixture(deployFixture);
    await fides.connect(s2).createListing(Q(5), DAY, "Bag", "");
    expect((await fides.getListing(1)).seller).to.equal(s2.address);
  });

  it("updateListing changes price, window and active and emits", async () => {
    const { fides, s1 } = await loadFixture(listedFixture);
    await expect(fides.connect(s1).updateListing(1, Q(12), 3n * DAY, false))
      .to.emit(fides, "ListingUpdated")
      .withArgs(1, Q(12), 3n * DAY, false);
    const l = await fides.getListing(1);
    expect(l.price).to.equal(Q(12));
    expect(l.deliveryWindow).to.equal(3n * DAY);
    expect(l.active).to.equal(false);
    expect(l.title).to.equal("Sneakers");
  });

  it("updateListing checks the caller, the listing and the terms", async () => {
    const { fides, s1, s2 } = await loadFixture(listedFixture);
    await expect(fides.connect(s2).updateListing(1, Q(1), DAY, true)).to.be.revertedWithCustomError(fides, "NotSeller");
    await expect(fides.connect(s1).updateListing(9, Q(1), DAY, true)).to.be.revertedWithCustomError(fides, "UnknownListing");
    await expect(fides.connect(s1).updateListing(0, Q(1), DAY, true)).to.be.revertedWithCustomError(fides, "UnknownListing");
    await expect(fides.connect(s1).updateListing(1, MIN_PRICE - 1n, DAY, true)).to.be.revertedWithCustomError(fides, "BadPrice");
    await expect(fides.connect(s1).updateListing(1, Q(1), 10, true)).to.be.revertedWithCustomError(fides, "BadWindow");
  });

  it("a deactivated listing blocks orders; reactivating allows them again", async () => {
    const { fides, s1, b1, price, window } = await loadFixture(listedFixture);
    await fides.connect(s1).updateListing(1, price, window, false);
    const c = newCode();
    await expect(fides.connect(b1).placeOrder(1, price, window, c.salt, c.codeHash)).to.be.revertedWithCustomError(
      fides,
      "ListingInactive",
    );
    await fides.connect(s1).updateListing(1, price, window, true);
    await fides.connect(b1).placeOrder(1, price, window, c.salt, c.codeHash);
  });

  it("listingsOf returns a seller's IDs in order", async () => {
    const { fides, s1, s2 } = await loadFixture(deployFixture);
    await fides.connect(s1).createListing(MIN_PRICE, DAY, "a", "");
    await fides.connect(s2).createListing(MIN_PRICE, DAY, "b", "");
    await fides.connect(s1).createListing(MIN_PRICE, DAY, "c", "");
    expect(await fides.listingsOf(s1.address)).to.deep.equal([1n, 3n]);
    expect(await fides.listingsOf(s2.address)).to.deep.equal([2n]);
    expect(await fides.listingsOf(fides.target)).to.deep.equal([]);
    expect(await fides.listingCount()).to.equal(3);
  });
});
