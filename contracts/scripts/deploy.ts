// Deploys Fides(QUSDC, treasury = deployer, 100 bps) and writes deployments/<network>.json.
//   npx hardhat run scripts/deploy.ts --network <name>
// QUSDC comes from QUSDC_ADDRESS, else QIE mainnet QUSDC. Mainnet deploys are run by the lead only.
import { ethers, network } from "hardhat";
import fs from "fs";
import path from "path";

const MAINNET_QUSDC = "0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5";
const FEE_BPS = 100;

async function main() {
  const [deployer] = await ethers.getSigners();
  if (!deployer) throw new Error(`no deployer account for network ${network.name} (DEPLOYER_PRIVATE_KEY in ../.env)`);
  const qusdc = process.env.QUSDC_ADDRESS ?? MAINNET_QUSDC;
  const treasury = deployer.address;
  console.log(`network ${network.name}, deployer ${deployer.address}, QUSDC ${qusdc}`);

  const fides = await (await ethers.getContractFactory("Fides")).deploy(qusdc, treasury, FEE_BPS);
  const receipt = await fides.deploymentTransaction()!.wait();
  const address = await fides.getAddress();
  const out = { address, block: receipt!.blockNumber, txHash: receipt!.hash, feeBps: FEE_BPS, treasury, qusdc };

  const dir = path.resolve(__dirname, "../deployments");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${network.name}.json`), JSON.stringify(out, null, 2) + "\n");
  console.log(JSON.stringify(out, null, 2));
  console.log(`verify: npx hardhat verify --network ${network.name} ${address} ${qusdc} ${treasury} ${FEE_BPS}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
