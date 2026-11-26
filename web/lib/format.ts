// Display helpers for the dashboard. Client-only callers: dates use the viewer's time zone.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");

/** 9705.882 → "9,705.88" */
export const usd = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 4.25 → "4.25 %" */
export const pct = (n: number) => `${n.toFixed(2)} %`;

/** "12 Oct 2026, 14:09" */
export function dateTime(unix: number) {
  const d = new Date(unix * 1000);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "12 Oct" */
export function dayMonth(unix: number) {
  const d = new Date(unix * 1000);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "2m", "3h", "5d" */
export function ago(unix: number, now: number) {
  const s = Math.max(0, now - unix);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86_400)}d`;
}

/** Term label: 1 → "O/N", 7 → "1W", 30 → "1M", otherwise "12d"; under a day "5m" / "2h" (testnet terms). */
export function termLabel(days: number) {
  if (days === 1) return "O/N";
  if (days === 7) return "1W";
  if (days === 30) return "1M";
  const s = Math.round(days * 86_400);
  if (s >= 86_400) return `${+days.toFixed(2)}d`;
  return s % 3600 === 0 ? `${s / 3600}h` : `${Math.round(s / 60)}m`;
}

/** Duration in words: "1 day", "30 days", "5 minutes", "2 hours". */
export function duration(days: number) {
  const s = Math.round(days * 86_400);
  const [n, unit] =
    s >= 86_400 ? [+days.toFixed(2), "day"] : s % 3600 === 0 ? [s / 3600, "hour"] : [Math.round(s / 60), "minute"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

export const shortHash = (hash: string) => `${hash.slice(0, 6)}…${hash.slice(-4)}`;

/** Sample hashes don't exist on testnet; link the explorer home so nothing 404s. */
export const hashscanTx = (hash: string, sample: boolean) =>
  sample ? "https://hashscan.io/testnet" : `https://hashscan.io/testnet/transaction/${hash}`;
