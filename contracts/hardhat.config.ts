import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import path from "path";

// Keys live in the repo-root .env (never committed). A missing file is fine for local work.
try {
  process.loadEnvFile(path.resolve(__dirname, "../.env"));
} catch {
  // no .env: tests run on the in-process Hardhat network
}

const accounts = process.env.DEPLOYER_PRIVATE_KEY ? [process.env.DEPLOYER_PRIVATE_KEY] : [];

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: { optimizer: { enabled: true, runs: 200 }, viaIR: true, evmVersion: "paris" },
  },
  networks: {
    hardhat: {},
    localhost: { url: "http://127.0.0.1:8545" },
    qie: {
      url: process.env.QIE_RPC ?? "https://rpc1mainnet.qie.digital",
      chainId: 1990,
      accounts,
      timeout: 120_000,
    },
  },
  etherscan: {
    apiKey: { qie: "blockscout" },
    customChains: [
      {
        network: "qie",
        chainId: 1990,
        urls: { apiURL: "https://mainnet.qie.digital/api", browserURL: "https://mainnet.qie.digital" },
      },
    ],
  },
  sourcify: { enabled: false },
  typechain: { outDir: "typechain-types", target: "ethers-v6" },
  mocha: { timeout: 120_000 },
};

export default config;
