// Run with `npm test`. The VECTOR constants are the same as contracts/test/code-vector.test.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Wallet, keccak256, toUtf8Bytes } from "ethers";
import { codeFromUrl, codeMessage, deriveCode, formatCode, hashCode, newSalt, parseCode, qrUrl } from "./code";
import type { Hex } from "./types";

const VECTOR = {
  privateKey: "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80", // Hardhat #0, public
  salt: "0x6d81c31fa69826a64fab69cee1a91b3f3256f47557c324d392cabbc0c6d56b48" as Hex, // keccak256("fides test vector")
  signature:
    "0x99e7b09c29a7eef19f8981e9f686dbb08dd0f989ff8185f72406a36696225fe054c2b2a4f62e35ec4b835450d01053fa4b4f0ca5a3bf6bf6110c66e8e4204a5e1c" as Hex,
  code: "0x3ecebec0ef366cda2675" as Hex,
  display: "7V7B-XG7F-6SPD-M9KN",
  codeHash: "0x24576afb92b6adc1ef87d8be36c1ffbb2f97e03c17f6353b4a4ad3de821202b2",
};

test("shared vector: signature → code → display → codeHash", async () => {
  assert.equal(keccak256(toUtf8Bytes("fides test vector")), VECTOR.salt);
  assert.equal(await new Wallet(VECTOR.privateKey).signMessage(codeMessage(VECTOR.salt)), VECTOR.signature);
  assert.equal(deriveCode(VECTOR.signature), VECTOR.code);
  assert.equal(formatCode(VECTOR.code), VECTOR.display);
  assert.equal(hashCode(VECTOR.code), VECTOR.codeHash);
});

test("parseCode accepts what people type and rejects junk", () => {
  for (const t of ["7V7B-XG7F-6SPD-M9KN", "7v7b xg7f 6spd m9kn", " 7V7BXG7F6SPDM9KN ", "7v7b-xg7f-6spd-m9kn"]) {
    assert.equal(parseCode(t), VECTOR.code, t);
  }
  assert.equal(parseCode("0000-0000-0000-0001"), "0x00000000000000000001");
  assert.equal(parseCode("OOOO-OOOO-OOOO-OOOI"), "0x00000000000000000001"); // O→0, I→1
  assert.equal(parseCode("oooo-oooo-oooo-oool"), "0x00000000000000000001"); // L→1
  assert.equal(parseCode("ZZZZ-ZZZZ-ZZZZ-ZZZZ"), "0xffffffffffffffffffff");
  for (const bad of ["", "7V7B-XG7F-6SPD-M9K", "7V7B-XG7F-6SPD-M9KNN", "UUUU-UUUU-UUUU-UUUU", "7V7B-XG7F-6SPD-M9K!"]) {
    assert.equal(parseCode(bad), null, bad);
  }
});

test("round trips: format → parse and derive → hash", () => {
  for (let i = 0; i < 200; i++) {
    const code = deriveCode(newSalt());
    assert.match(code, /^0x[0-9a-f]{20}$/);
    assert.equal(parseCode(formatCode(code)), code);
    assert.match(formatCode(code), /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/);
    assert.equal(hashCode(code), keccak256(code));
  }
});

test("qrUrl and codeFromUrl", () => {
  const url = qrUrl("https://fides.example/", 12, VECTOR.code);
  assert.equal(url, "https://fides.example/o/12#c=7V7BXG7F6SPDM9KN");
  assert.deepEqual(codeFromUrl(url), { orderId: 12, code: VECTOR.code });
  assert.deepEqual(codeFromUrl("#c=7v7b-xg7f-6spd-m9kn"), { orderId: null, code: VECTOR.code });
  assert.deepEqual(codeFromUrl("c=7V7BXG7F6SPDM9KN"), { orderId: null, code: VECTOR.code });
  assert.deepEqual(codeFromUrl("https://fides.example/o/7"), { orderId: 7, code: null });
  assert.deepEqual(codeFromUrl("#c=nope"), { orderId: null, code: null });
});

test("newSalt is 32 random bytes", () => {
  assert.match(newSalt(), /^0x[0-9a-f]{64}$/);
  assert.notEqual(newSalt(), newSalt());
});
