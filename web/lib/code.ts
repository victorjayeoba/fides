// Delivery code (BUILD-PLAN §6). Tested by lib/code.test.ts against the vector in contracts/test/code-vector.test.ts.
// code = first 10 bytes of keccak256(personal_sign(codeMessage(salt))); shown as 16 Crockford base32 chars.
// codeHash = keccak256(code) must equal what Fides.sol computes: keccak256(abi.encodePacked(bytes10 code)).

import { Signature, dataSlice, hexlify, keccak256 } from "ethers";
import type { Hex } from "@/lib/types";

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford: no I, L, O, U
const CODE_RE = /^0x[0-9a-fA-F]{20}$/;

/** The exact text the buyer signs. */
export function codeMessage(salt: Hex): string {
  return `Fides delivery code\n\nOrder key: ${salt.toLowerCase()}\n\nSigning is free and moves no money. Keep this code private until you have checked your item.\n\nIf any site other than Fides checkout or your own Fides order page asks you to sign this, it is trying to steal your order.`;
}

/** 32 random bytes from crypto.getRandomValues. */
export function newSalt(): Hex {
  return hexlify(crypto.getRandomValues(new Uint8Array(32))) as Hex;
}

/** 65-byte signature → 10-byte code as 0x + 20 hex chars. */
export function deriveCode(signature: Hex): Hex {
  // Normalise first: some wallets return v = 0/1, others 27/28, for the same signature.
  return dataSlice(keccak256(Signature.from(signature).serialized), 0, 10) as Hex;
}

/** The 16 base32 characters, no dashes. */
function base32(code: Hex): string {
  if (!CODE_RE.test(code)) throw new Error("A delivery code is 10 bytes");
  const n = BigInt(code);
  let s = "";
  for (let i = 15; i >= 0; i--) s += ALPHABET[Number((n >> BigInt(5 * i)) & 31n)];
  return s;
}

/** 10-byte code → "K7QM-3XRP-W2HD-9FBN". */
export function formatCode(code: Hex): string {
  return base32(code).match(/.{4}/g)!.join("-");
}

/** Typed or scanned text (any case, with or without dashes/spaces; Crockford I/L→1, O→0) → code, or null. */
export function parseCode(text: string): Hex | null {
  const s = text.toUpperCase().replace(/[\s-]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0");
  if (s.length !== 16) return null;
  let n = 0n;
  for (const ch of s) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) return null;
    n = (n << 5n) | BigInt(v);
  }
  return `0x${n.toString(16).padStart(20, "0")}`;
}

/** keccak256 of the 10 code bytes. */
export function hashCode(code: Hex): Hex {
  if (!CODE_RE.test(code)) throw new Error("A delivery code is 10 bytes");
  return keccak256(code) as Hex;
}

/** What the buyer's QR encodes: `${origin}/o/${orderId}#c=${16 chars, no dashes}`. */
export function qrUrl(origin: string, orderId: number, code: Hex): string {
  return `${origin.replace(/\/+$/, "")}/o/${orderId}#c=${base32(code)}`;
}

/** Reads `#c=…` from a location hash or a full scanned URL. */
export function codeFromUrl(urlOrHash: string): { orderId: number | null; code: Hex | null } {
  const text = urlOrHash.trim();
  const order = text.match(/\/o\/(\d+)(?:[/?#]|$)/);
  const orderId = order ? Number(order[1]) : null;
  const hash = text.includes("#") ? text.slice(text.indexOf("#") + 1) : text.startsWith("c=") ? text : "";
  const c = new URLSearchParams(hash).get("c");
  return { orderId: orderId && Number.isSafeInteger(orderId) ? orderId : null, code: c ? parseCode(c) : null };
}
