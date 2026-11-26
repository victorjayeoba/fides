// Local demo chain: deploys MockQUSDC + Fides on `hardhat node` and fills it with orders in every state.
//   npx hardhat node --hostname 127.0.0.1 --port 8545     (one terminal)
//   npx hardhat run scripts/dev-seed.ts --network localhost
// Re-runnable: after a node restart the addresses come out the same (fresh nonces).
// Writes web/.env.development.local (git-ignored). Every key here is a public Hardhat test key.
import { ethers, network } from "hardhat";
import { HDNodeWallet, Mnemonic, dataSlice, hexlify, keccak256, parseUnits, randomBytes } from "ethers";
import fs from "fs";
import path from "path";

const Q = (n: number) => parseUnits(String(n), 6);
const HARDHAT_MNEMONIC = "test test test test test test test test test test test junk";
const DAY = 86_400;

const codeMessage = (salt: string) =>
  `Fides delivery code\n\nOrder key: ${salt}\n\nSigning is free and moves no money. Keep this code private until you have checked your item.\n\nIf any site other than Fides checkout or your own Fides order page asks you to sign this, it is trying to steal your order.`;

async function main() {
  if (network.name !== "localhost") throw new Error("dev-seed runs on --network localhost only");
  const signers = await ethers.getSigners();
  const [deployer, tunde, ada, buyerA, buyerB] = signers;
  const relayer = signers[9];

  const qusdc = await (await ethers.getContractFactory("MockQUSDC")).deploy();
  await qusdc.waitForDeployment();
  const fides = await (await ethers.getContractFactory("Fides")).deploy(await qusdc.getAddress(), deployer.address, 100);
  const deployReceipt = await fides.deploymentTransaction()!.wait();
  const fidesAddr = await fides.getAddress();

  for (const s of signers) await (await qusdc.mint(s.address, Q(1_000))).wait();

  // Approve exactly what each step spends, like the app does, so allowances end at 0.
  const approve = async (who: typeof deployer, amount: bigint) =>
    (await qusdc.connect(who).approve(fidesAddr, amount)).wait();
  const send = async (p: Promise<{ wait: () => Promise<unknown> }>) => (await p).wait();

  await approve(tunde, Q(100));
  await send(fides.connect(tunde).deposit(Q(100)));
  await send(
    fides
      .connect(tunde)
      .setProfile(JSON.stringify({ about: "Ankara, sneakers and bags. Lekki pickup or rider delivery.", city: "Lagos", whatsapp: "2348000000000", instagram: "tunde.styles" })),
  );
  await send(fides.connect(tunde).createListing(Q(25), 3 * DAY, "Ankara two-piece", "https://picsum.photos/seed/ankara/640/480"));
  await send(fides.connect(tunde).createListing(Q(15), DAY, "Leather sandals", ""));
  await send(fides.connect(tunde).createListing(Q(10), 300, "Beaded bag (express)", ""));

  await approve(ada, Q(20));
  await send(fides.connect(ada).deposit(Q(20)));
  await send(fides.connect(ada).createListing(Q(8), 7 * DAY, "Shea butter set", ""));

  // Orders: the buyer signs the code message, exactly as the checkout does.
  const codes: Record<number, string> = {};
  const order = async (buyer: typeof deployer, listingId: number) => {
    const l = await fides.getListing(listingId);
    const salt = hexlify(randomBytes(32));
    const code = dataSlice(keccak256(await buyer.signMessage(codeMessage(salt))), 0, 10);
    await approve(buyer, l.price);
    await send(fides.connect(buyer).placeOrder(listingId, l.price, l.deliveryWindow, salt, keccak256(code)));
    const id = Number(await fides.orderCount());
    codes[id] = code;
    return id;
  };

  const open = await order(buyerA, 1); // #1 open
  const delivered = await order(buyerB, 2); // #2 delivered by code, submitted by the relayer
  await send(fides.connect(relayer).confirmDelivery(delivered, codes[delivered]));
  const received = await order(buyerA, 4); // #3 ada, buyer tapped "I received it"
  await send(fides.connect(buyerA).confirmReceived(received));
  const refunded = await order(buyerB, 3); // #4 refunded by tunde
  await send(fides.connect(tunde).refund(refunded));
  const claimed = await order(buyerA, 3); // #5 5-minute window, claimed after time travel
  await network.provider.send("evm_increaseTime", [301]);
  await network.provider.send("evm_mine", []);
  await send(fides.connect(buyerA).claim(claimed));

  const relayerKey = HDNodeWallet.fromMnemonic(Mnemonic.fromPhrase(HARDHAT_MNEMONIC), "m/44'/60'/0'/0/9").privateKey;
  const out = {
    address: fidesAddr,
    block: deployReceipt!.blockNumber,
    txHash: deployReceipt!.hash,
    feeBps: 100,
    treasury: deployer.address,
    qusdc: await qusdc.getAddress(),
  };
  const dir = path.resolve(__dirname, "../deployments");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "localhost.json"), JSON.stringify(out, null, 2) + "\n");

  const env = [
    "# Written by contracts/scripts/dev-seed.ts. Local Hardhat chain only; every key is a public test key.",
    "NEXT_PUBLIC_CHAIN=local",
    `NEXT_PUBLIC_FIDES_ADDRESS=${fidesAddr}`,
    `NEXT_PUBLIC_QUSDC_ADDRESS=${out.qusdc}`,
    `NEXT_PUBLIC_FIDES_BLOCK=${out.block}`,
    `LOCAL_NAMES=${tunde.address}=tunde.qie,${ada.address}=ada.qie`,
    `RELAYER_PRIVATE_KEY=${relayerKey}`,
    "",
  ].join("\n");
  fs.writeFileSync(path.resolve(__dirname, "../../web/.env.development.local"), env);

  console.log(
    JSON.stringify(
      {
        fides: fidesAddr,
        qusdc: out.qusdc,
        deployBlock: out.block,
        tunde: tunde.address,
        ada: ada.address,
        buyers: [buyerA.address, buyerB.address],
        relayer: relayer.address,
        orders: { open, delivered, received, refunded, claimed },
        openOrderCode: codes[open],
      },
      null,
      2,
    ),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
