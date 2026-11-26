// QIE mainnet (or a local Hardhat chain for development). Public addresses, not secrets (BUILD-PLAN §8.2).
// Frozen: change via the lead. Shared by server reads, API routes and wallet writes.

const QIE = {
  id: 1990,
  hexId: "0x7c6",
  name: "QIE Mainnet",
  rpcUrls: ["https://rpc1mainnet.qie.digital", "https://rpc2mainnet.qie.digital", "https://rpc3mainnet.qie.digital"],
  explorer: "https://mainnet.qie.digital",
  native: { name: "QIE", symbol: "QIE", decimals: 18 },
} as const;

const LOCAL = {
  id: 31337,
  hexId: "0x7a69",
  name: "Localhost",
  rpcUrls: ["http://127.0.0.1:8545"],
  explorer: "",
  native: { name: "Ether", symbol: "ETH", decimals: 18 },
} as const;

export const CHAIN = process.env.NEXT_PUBLIC_CHAIN === "local" ? LOCAL : QIE;

export const ADDRESSES = {
  fides: (process.env.NEXT_PUBLIC_FIDES_ADDRESS ?? "0x0000000000000000000000000000000000000000") as `0x${string}`,
  qusdc: (process.env.NEXT_PUBLIC_QUSDC_ADDRESS ?? "0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5") as `0x${string}`,
  qiedexRouter: "0x08cd2e72e156D8563B4351eb4065C262A9f553Ef",
  wqie: "0x0087904D95BEe9E5F24dc8852804b547981A9139",
  qieUsdOracle: "0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17",
} as const;

export const FIDES_DEPLOY_BLOCK = Number(process.env.NEXT_PUBLIC_FIDES_BLOCK ?? 0);

/** QUSDC has 6 decimals on QIE. */
export const QUSDC_DECIMALS = 6;

export const explorerTx = (hash: string) => (CHAIN.explorer ? `${CHAIN.explorer}/tx/${hash}` : "#");
export const explorerAddress = (address: string) => (CHAIN.explorer ? `${CHAIN.explorer}/address/${address}` : "#");
