// Display helpers. Amounts arrive as QUSDC 6-dp integer strings; times as unix seconds (lib/types.ts).
// Dates use the viewer's time zone, so call them from client components (or accept server time on SSR).

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (n: number) => String(n).padStart(2, "0");

/** "40000000" → "40.00"; keeps sub-cent digits when they exist ("0.015"). Never rounds money away. */
export function qusdc(amount6: string | bigint | number) {
  const v = BigInt(amount6);
  const neg = v < 0n;
  const abs = neg ? -v : v;
  const whole = (abs / 1_000_000n).toLocaleString("en-US");
  let frac = (abs % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  if (frac.length < 2) frac = frac.padEnd(2, "0");
  return `${neg ? "-" : ""}${whole}.${frac}`;
}

/** "40.00 QUSDC" */
export const qusdcText = (amount6: string | bigint | number) => `${qusdc(amount6)} QUSDC`;

/** User input "40", "40.5", "1,000.25" → 6-dp bigint, or null if it isn't a positive amount with ≤ 6 decimals. */
export function parseQusdc(text: string): bigint | null {
  const t = text.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{0,6})?$/.test(t) && !/^\.\d{1,6}$/.test(t)) return null;
  const [w = "0", f = ""] = t.split(".");
  const v = BigInt(w || "0") * 1_000_000n + BigInt(f.padEnd(6, "0") || "0");
  return v > 0n ? v : null;
}

/** Native QIE wei → "1.2345" (4 dp, truncated). */
export function qie(wei: string | bigint) {
  const v = BigInt(wei);
  const whole = v / 10n ** 18n;
  const frac = ((v % 10n ** 18n) / 10n ** 14n).toString().padStart(4, "0");
  return `${whole.toLocaleString("en-US")}.${frac}`;
}

/** Dollars: 2.1 → "$2.10"; under $1 keeps `sig` significant digits: usd(0.17508, 4) → "$0.1751", usd(0.000175, 1) → "$0.0002". */
export const usd = (n: number, sig = 2) =>
  "$" +
  (n >= 1
    ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : n.toLocaleString("en-US", { maximumSignificantDigits: sig }));

/** 101_468 → "1d 04:11:08"; under a day → "04:11:08". */
export function countdown(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const days = Math.floor(s / 86_400);
  const hms = `${pad(Math.floor((s % 86_400) / 3_600))}:${pad(Math.floor((s % 3_600) / 60))}:${pad(s % 60)}`;
  return days > 0 ? `${days}d ${hms}` : hms;
}

/** "Sat 28 Nov, 14:00" */
export function deadlineText(unix: number) {
  const d = new Date(unix * 1000);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "12 Oct 2026, 14:09" */
export function dateTime(unix: number) {
  const d = new Date(unix * 1000);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "Sep 2026" */
export function monthYear(unix: number) {
  const d = new Date(unix * 1000);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "just now", "5 min ago", "2 h ago", "3 d ago" */
export function ago(unix: number, now = Date.now() / 1000) {
  const s = Math.max(0, now - unix);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86_400)} d ago`;
}

/** Delivery window in words: 259_200 → "3 days", 300 → "5 minutes", 7_200 → "2 hours". */
export function duration(seconds: number) {
  const [n, unit] =
    seconds >= 86_400 && seconds % 86_400 === 0
      ? [seconds / 86_400, "day"]
      : seconds >= 3_600 && seconds % 3_600 === 0
        ? [seconds / 3_600, "hour"]
        : seconds >= 86_400
          ? [+(seconds / 86_400).toFixed(1), "day"]
          : seconds >= 3_600
            ? [+(seconds / 3_600).toFixed(1), "hour"]
            : [Math.round(seconds / 60), "minute"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

export const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;
export const shortHash = (hash: string) => `${hash.slice(0, 6)}…${hash.slice(-4)}`;

/** Seller's display name: "tunde.qie" or "0x9f3a…8c21". */
export const sellerLabel = (name: string | null, address: string) => name ?? shortAddress(address);

/** Path segment for a seller page: the .qie name when verified, else the address. */
export const sellerHandle = (name: string | null, address: string) => name ?? address;

/** wa.me link from a typed phone number ("+234 801 234 5678"), or null. */
export function whatsappUrl(phone?: string, text?: string) {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length < 7) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** instagram.com link from "@tunde.kicks" or a full URL, or null. */
export function instagramUrl(handle?: string) {
  const h = (handle ?? "").trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/\/.*$/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(h) ? `https://instagram.com/${h}` : null;
}

/** Public site origin for metadata and every link people copy or share. Set NEXT_PUBLIC_SITE_URL in production;
 *  on Vercel the production domain is used if it isn't set. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000")
).replace(/\/+$/, "");

/** SITE_URL without the protocol, for display: "fides.example.com". */
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, "");
