// Run with `npm test`. The VECTOR constants are the same as contracts/test/code-vector.test.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Signature, Wallet, keccak256, toUtf8Bytes } from "ethers";
import { codeFromUrl, codeMessage, deriveCode, formatCode, hashCode, newSalt, parseCode, qrUrl } from "./code";
import type { Hex } from "./types";

const VECTOR = {
  privateKey: "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80", // Hardhat #0, public
  salt: "0x6d81c31fa69826a64fab69cee1a91b3f3256f47557c324d392cabbc0c6d56b48" as Hex, // keccak256("fides test vector")
  signature:
    "0x269d9477664c22a2e5af12a319cebcdb9a00664981be6178e1dead06db5cbf7905d47846a927db8661b57a4495930d8461ad1fb3710d8639162a0b93bf9cf6511c" as Hex,
  code: "0xddd86fb0464ee6778937" as Hex,
  display: "VQC6-ZC26-9VK7-F29Q",
  codeHash: "0xb58a2162f347185241ae09f0fdb676b61ab0c7544e9e92ba4cd0266634d0a4c1",
};

test("shared vector: signature → code → display → codeHash", async () => {
  assert.equal(keccak256(toUtf8Bytes("fides test vector")), VECTOR.salt);
  assert.equal(await new Wallet(VECTOR.privateKey).signMessage(codeMessage(VECTOR.salt)), VECTOR.signature);
  assert.equal(deriveCode(VECTOR.signature), VECTOR.code);
  assert.equal(formatCode(VECTOR.code), VECTOR.display);
  assert.equal(hashCode(VECTOR.code), VECTOR.codeHash);
});

test("wallets that return v = 0/1 instead of 27/28 get the same code", () => {
  const sig = Signature.from(VECTOR.signature);
  const raw = (sig.r + sig.s.slice(2) + (sig.v - 27).toString(16).padStart(2, "0")) as Hex;
  assert.notEqual(raw, VECTOR.signature);
  assert.equal(deriveCode(raw), VECTOR.code);
});

test("parseCode accepts what people type and rejects junk", () => {
  for (const t of ["VQC6-ZC26-9VK7-F29Q", "vqc6 zc26 9vk7 f29q", " VQC6ZC269VK7F29Q ", "vqc6-zc26-9vk7-f29q"]) {
    assert.equal(parseCode(t), VECTOR.code, t);
  }
  assert.equal(parseCode("0000-0000-0000-0001"), "0x00000000000000000001");
  assert.equal(parseCode("OOOO-OOOO-OOOO-OOOI"), "0x00000000000000000001"); // O→0, I→1
  assert.equal(parseCode("oooo-oooo-oooo-oool"), "0x00000000000000000001"); // L→1
  assert.equal(parseCode("ZZZZ-ZZZZ-ZZZZ-ZZZZ"), "0xffffffffffffffffffff");
  for (const bad of ["", "7V7B-XG7F-6SPD-M9K", "VQC6-ZC26-9VK7-F29QN", "UUUU-UUUU-UUUU-UUUU", "7V7B-XG7F-6SPD-M9K!"]) {
    assert.equal(parseCode(bad), null, bad);
  }
});

test("round trips: format → parse, and hash", () => {
  for (let i = 0; i < 200; i++) {
    const code = newSalt().slice(0, 22) as Hex; // 10 random bytes
    assert.match(code, /^0x[0-9a-f]{20}$/);
    assert.equal(parseCode(formatCode(code)), code);
    assert.match(formatCode(code), /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/);
    assert.equal(hashCode(code), keccak256(code));
  }
});

test("qrUrl and codeFromUrl", () => {
  const url = qrUrl("https://fides.example/", 12, VECTOR.code);
  assert.equal(url, "https://fides.example/o/12#c=VQC6ZC269VK7F29Q");
  assert.deepEqual(codeFromUrl(url), { orderId: 12, code: VECTOR.code });
  assert.deepEqual(codeFromUrl("#c=vqc6-zc26-9vk7-f29q"), { orderId: null, code: VECTOR.code });
  assert.deepEqual(codeFromUrl("c=VQC6ZC269VK7F29Q"), { orderId: null, code: VECTOR.code });
  assert.deepEqual(codeFromUrl("https://fides.example/o/7"), { orderId: 7, code: null });
  assert.deepEqual(codeFromUrl("#c=nope"), { orderId: null, code: null });
});

test("newSalt is 32 random bytes", () => {
  assert.match(newSalt(), /^0x[0-9a-f]{64}$/);
  assert.notEqual(newSalt(), newSalt());
});
