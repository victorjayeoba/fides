"use client";

import { usd } from "@/lib/format";
import type { QiePrice } from "@/lib/oracle";
import { usePoll } from "@/lib/use-api";

/** QIE/USD from the QIE Oracle (GET /api/v1/price/qie). For checkout and footer lines. Nothing until it loads. */
export function useQiePrice(enabled = true) {
  return usePoll<QiePrice>(enabled ? "/api/v1/price/qie" : null).data;
}

/** "1 QIE = $0.1751 · QIE Oracle", live. Renders nothing off mainnet or while loading. */
export function QiePriceTag() {
  const price = useQiePrice();
  if (!price) return null;
  return (
    <span title={`QIE/USD feed on QIE Mainnet, updated ${new Date(price.updatedAt * 1000).toLocaleString()}`}>
      1 QIE = <span className="font-mono tabular-nums">{usd(price.usd, 4)}</span> · QIE Oracle
    </span>
  );
}
