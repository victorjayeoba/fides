# Security

Fides is a hackathon build. **It has not been audited.** Keep bonds small (tens of QUSDC, not thousands) until it
has been.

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
- **The contract can't be patched.** With no admin key, a bug can't be fixed in place; a new version would be a
  new contract that sellers move to by withdrawing their free bond.

## Reporting

Please report security issues privately to the repository owner rather than in a public issue.
