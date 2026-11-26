// Delivery code (BUILD-PLAN §6). Signatures frozen by the lead; Agent A implements and tests (lib/code.test.ts).
// code = first 10 bytes of keccak256(personal_sign(codeMessage(salt))); shown as 16 Crockford base32 chars.
// codeHash = keccak256(code) must equal what Fides.sol computes: keccak256(abi.encodePacked(bytes10 code)).

import type { Hex } from "@/lib/types";

const todo = (name: string): never => {
  throw new Error(`lib/code.ts: ${name} is not implemented yet`);
};

/** The exact text the buyer signs. */
export function codeMessage(salt: Hex): string {
  return todo(`codeMessage(${salt})`);
}

/** 32 random bytes from crypto.getRandomValues. */
export function newSalt(): Hex {
  return todo("newSalt()");
}

/** Signature → 10-byte code as 0x + 20 hex chars. */
export function deriveCode(signature: Hex): Hex {
  return todo(`deriveCode(${signature})`);
}

/** 10-byte code → "K7QM-3XRP-W2HD-9FBN". */
export function formatCode(code: Hex): string {
  return todo(`formatCode(${code})`);
}

/** Typed or scanned text (any case, with or without dashes/spaces; Crockford I/L→1, O→0) → code, or null. */
export function parseCode(text: string): Hex | null {
  return todo(`parseCode(${text})`);
}

/** keccak256 of the 10 code bytes. */
export function hashCode(code: Hex): Hex {
  return todo(`hashCode(${code})`);
}

/** What the buyer's QR encodes: `${origin}/o/${orderId}#c=${16 chars, no dashes}`. */
export function qrUrl(origin: string, orderId: number, code: Hex): string {
  return todo(`qrUrl(${origin}, ${orderId}, ${code})`);
}

/** Reads `#c=…` from a location hash or a full scanned URL. */
export function codeFromUrl(urlOrHash: string): { orderId: number | null; code: Hex | null } {
  return todo(`codeFromUrl(${urlOrHash})`);
}
