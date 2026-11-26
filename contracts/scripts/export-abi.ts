// Writes web/lib/chain/abi.json (the ABI array only). This is the web app's only ABI source.
import { artifacts } from "hardhat";
import fs from "fs";
import path from "path";

async function main() {
  const { abi } = await artifacts.readArtifact("Fides");
  const out = path.resolve(__dirname, "../../web/lib/chain/abi.json");
  fs.writeFileSync(out, JSON.stringify(abi, null, 2) + "\n");
  console.log(`wrote ${abi.length} ABI entries to ${out}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
