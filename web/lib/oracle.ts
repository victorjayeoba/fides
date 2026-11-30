// QIE/USD from the QIE Oracle (a Chainlink AggregatorV3 feed on QIE Mainnet). SERVER ONLY; the browser reads
// GET /api/v1/price/qie. Cached 60 s per server process.
import { Contract } from "ethers";
import { ADDRESSES, CHAIN } from "@/lib/chain/config";
import { rpc } from "@/lib/chain/read";

export interface QiePrice {
  /** US dollars per 1 QIE. */
  usd: number;
  /** Unix seconds of the oracle's last update. */
  updatedAt: number;
  source: "QIE Oracle";
}

const ABI = [
  "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
];
const DECIMALS = 8; // the feed's decimals(); fixed for a Chainlink aggregator
const TTL_MS = 60_000;
let cache: { until: number; price: Promise<QiePrice> } | null = null;

async function read(): Promise<QiePrice> {
  if (CHAIN.id !== 1990) throw new Error("The QIE Oracle is only on QIE Mainnet.");
  const [, answer, , updatedAt] = (await rpc((p) =>
    new Contract(ADDRESSES.qieUsdOracle, ABI, p).latestRoundData(),
  )) as [bigint, bigint, bigint, bigint, bigint];
  if (answer <= 0n) throw new Error("The QIE Oracle returned no price.");
  return { usd: Number(answer) / 10 ** DECIMALS, updatedAt: Number(updatedAt), source: "QIE Oracle" };
}

/** Latest QIE/USD. Rejects off mainnet or when the oracle can't be read. */
export function getQiePrice(): Promise<QiePrice> {
  if (!cache || cache.until < Date.now()) {
    const price = read();
    cache = { until: Date.now() + TTL_MS, price };
    price.catch(() => cache?.price === price && (cache = null)); // don't cache a failure
  }
  return cache.price;
}
