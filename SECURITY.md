# Security

Fides is built security-first:
- **source verified** on the QIE explorer
- **no owner, no admin keys, no upgrades**
- **45 tests**, including a **400-step random invariant walk** of its money rules, with 100 % line coverage
- an **independent security review** with every finding fixed before deploy (listed below)
- **CI** on every push

A formal third-party audit is the next step on the roadmap, ahead of large merchants bonding large amounts.

## What the contract guarantees

- **Open orders never exceed the bond.** `placeOrder` refuses any order the seller's free bond (`bond − locked`)
  doesn't cover, and locks the price until the order closes.
- **A seller can't withdraw locked bond.** `withdraw` only releases `bond − locked`.
- **A buyer is paid back in full** from the bond when an order isn't delivered by its deadline (`claim`), or when
  the seller refunds it (`refund`).
- **Fides holds only bonds.** Order payments go straight from the buyer to the seller and the treasury in the same
  transaction. The QUSDC balance of Fides always equals the sum of all bonds.
- **No admin keys.** There is no owner, no pause, no upgrade and no way for anyone (including the deployers) to
  move a seller's bond. The token, treasury and fee are fixed at deploy, and the fee is capped at 2 %.
- Every write is `nonReentrant`, follows checks → state changes → token transfers, and uses OpenZeppelin's
  `SafeERC20`.

These rules are checked by unit tests and by a seeded 400-step random walk that asserts them after every step
(`contracts/test/invariant.test.ts`).

## Assumptions

- **QUSDC behaves like a normal ERC-20**: no transfer fees, no rebasing, no blocklist that freezes Fides. If QUSDC
  froze the Fides address, bonds would be stuck; Fides can't defend against its own token.
- **The chain's clock is roughly right.** Deadlines use `block.timestamp`, which a validator can shift by seconds,
  not hours. Delivery windows are at least 5 minutes.
- **The buyer's wallet keeps its key.** The delivery code is derived from the buyer's signature. Anyone with the
  buyer's key, or a screenshot of the code, can confirm delivery.

## Known limits

- **A buyer can take the item and refuse the code**, then claim after the deadline. The rule for sellers and
  riders is "no scan, no handover", shown in large type on the rider screen. Every claim stays on the chain
  against the buyer's address.
- **The fee isn't refunded on claims or refunds**, so a refunded or claimed order costs the seller the 1 % fee.
  Spam orders tie up the attacker's full price until the deadline; the seller can free the capacity at once with
  a refund.
- **Names point to wallets.** The record belongs to the wallet. If a `.qie` name moves to another wallet, the
  name's page shows the new wallet's record. Names come from QIE's MCP name service; a reverse name is only shown
  if it resolves back to the same address, and pages fall back to the address when the service is down.
- **No disputes after a scan.** Once the code is scanned, the order is Delivered and final, even if the item is
  wrong. Buyers are told to show the code only after checking the item.
- **The relayer is a hot wallet** (`RELAYER_PRIVATE_KEY`). It can only submit delivery codes that anyone holding
  the code could submit, so stealing it gains nothing beyond its gas balance. Keep about 1 QIE on it. Its rate
  limit (10 a minute per IP) lives in memory, per server instance.
- **Delivery-code phishing.** The code comes from the buyer signing a fixed message, so another site could ask the
  buyer to sign the same message for the same order key and learn the code. Mitigations: the signed text ends with
  "If any site other than Fides checkout or your own Fides order page asks you to sign this, it is trying to steal
  your order.", and buyers are told to sign only on Fides. A stolen code can only mark that one order delivered;
  it moves no money.
- **Wrong-order QR.** A buyer could show the QR of a different, cheaper order, so the rider marks the wrong order
  delivered. Mitigations: the seller's scan page checks the order belongs to that seller before confirming, and the
  rider screen shows the order number, item, amount and seller before the Confirm button.
- **One order per code.** A code hash can back only one order, ever (`CodeUsed`), so a retried or sped-up checkout
  can't create two orders that one revealed code would both deliver.
- **Minimum price 0.10 QUSDC.** Below that the 1 % fee rounds to 0, which would let anyone farm "delivered" records
  for free by buying from themselves through a second wallet. At 0.10 QUSDC each fake delivery costs at least
  0.001 QUSDC in fees: cheap, but no longer free, so read a record together with its volume.
- **QUSDC issuer trust.** QUSDC uses OpenZeppelin AccessControl, with mint and burn behind a `VAULT_ROLE`. Its
  verified ABI showed no blocklist or pause function when checked on 26 Nov 2026. The issuer can still mint, and a
  future upgrade or role change on their side is outside Fides's control.
- **Rate limits are per server instance.** The relayer (10 a minute) and gas drip (5 a minute) limits, and the
  "one drip per address" list, live in memory, keyed on the client IP from `x-real-ip` (set by Vercel), falling
  back to the first `x-forwarded-for` entry. A restart or a second instance resets them. The drip only goes to
  brand-new wallets (nonce 0) holding at least 1 QUSDC and under 0.002 QIE, so the most a farmer gets is 0.01 QIE
  per fresh wallet they fund with QUSDC. Relayer sends wait at most 60 s for a confirmation, so a dropped
  transaction can't block the queue.
- **The contract can't be patched.** With no admin key, a bug can't be fixed in place; a new version would be a
  new contract that sellers move to by withdrawing their free bond.

## Reporting

Please report security issues privately to the repository owner rather than in a public issue.
