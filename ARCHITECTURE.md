# How Fides works

This file explains the whole build in plain words: the contract, the delivery code, the server and the pages.
If you can explain every section here, you can answer any question a judge asks.

## What Fides is

Fides lets a small online seller put money behind their name. The seller locks QUSDC (QIE's dollar stablecoin)
in a contract as a **bond**. Buyers pay the seller directly, and each order **locks** part of that bond until the
item is delivered. Delivery is proven when the rider scans a **delivery code** that only the buyer has. If the
order isn't delivered by its deadline, the buyer **claims** the full price back out of the seller's bond. The
contract counts each seller's delivered orders and claims, so a seller's track record is public, can't be faked,
and follows their `.qie` name.

## The system picture

```
 Buyer's phone                                  Seller's / rider's phone
 /s/tunde.qie → /pay/7 → /o/12                  /dashboard · camera scan → /o/12#c=CODE
        │                                                     │
        ▼                                                     ▼
 ┌───────────────────────── Next.js app (Vercel) ─────────────────────────┐
 │ pages read Fides straight from the chain over JSON-RPC (no database)   │
 │ /api/v1/*        public trust API: any app can read a seller's record  │
 │ /api/names       .qie ⇄ address through QIE's own MCP name service     │
 │ /api/relay/...   our relayer wallet submits a rider's delivery code    │
 └──────────────┬──────────────────────────────────────────┬──────────────┘
                │ reads (JSON-RPC)                          │ writes, signed in the user's own wallet
                ▼                                           ▼
 ┌──────────────────────────── Fides.sol on QIE ──────────────────────────┐
 │ bonds · listings · orders · each seller's record                       │
 │ holds only the bonds · no owner, no admin, no upgrades                 │
 └─────────────────────────────────────────────────────────────────────────┘
```

Three parts:

1. **`contracts/contracts/Fides.sol`**: one contract holds every bond, listing and order. It is the only place
   money moves. It has no owner and no admin functions, so nobody (including us) can touch a bond.
2. **Server routes** in `web/app/api/`: things the chain can't do by itself: look up `.qie` names, let a rider
   confirm without a wallet, and serve a public JSON API. They never hold user money and never sign for users.
3. **Pages** in `web/app/`: the seller page, checkout, the order page and the seller console. They read the
   contract through `web/lib/chain/read.ts` (server) and send transactions through `web/lib/chain/write.ts`
   (in the browser, signed by the user's wallet).

There is no database. Every number on every page comes from the contract.

## The contract, function by function

All amounts are QUSDC with 6 decimals, so `10_000_000` means 10.00 QUSDC. Listing and order IDs start at 1, so 0
always means "none". Every write function is `nonReentrant` and follows the same order: **check** everything,
then **change** storage, then **move tokens** last. That order means a token can't call back into Fides halfway
through a change.

The constructor takes three values that can never change afterwards (`immutable`): the QUSDC token, the
**treasury** address that receives the fee, and the fee in basis points (100 = 1 %). It refuses a fee above
2 % (`FeeTooHigh`).

Each seller has a record (`Seller` struct):

| Field | Meaning |
|---|---|
| `bond` | QUSDC this seller has in Fides |
| `locked` | the part of `bond` covering open orders, always ≤ `bond` |
| `free` | `bond − locked`, what new orders can still use and what the seller can withdraw |
| `volume` | lifetime value of orders placed with this seller |
| `since` | time of the first deposit ("selling since") |
| `open`, `delivered`, `claimed`, `refunded` | counters of orders in each state |

### Bond

- **`deposit(amount)`**: moves `amount` QUSDC from the seller into Fides and adds it to their bond. The first
  deposit sets `since`. Zero is refused (`ZeroAmount`).
- **`withdraw(amount)`**: sends bond back to the seller, but only the **free** part. If `amount > bond − locked`
  it reverts with `ExceedsFree(free)`, which tells the app the exact amount that is allowed. Why: the locked part
  is the buyers' protection for orders still open. A seller can't pull it out from under them.
- **`setProfile(json)`**: stores a short JSON profile (about, city, WhatsApp, Instagram), at most 500 bytes. The
  app reads it defensively: unknown or broken fields are ignored.

### Listings

- **`createListing(price, window, title, media)`**: a product with a fixed price (at least 0.10 QUSDC, `BadPrice`)
  and a **delivery window**, the time the seller has to deliver after payment (5 minutes to 60 days). The minimum
  price exists because below 0.10 the 1 % fee rounds to zero, and fake "delivered" records would cost nothing. The title is 1 to 80 bytes and the optional
  image URL at most 200 bytes (`TextTooLong`). A seller can list before bonding, but nobody can buy until the
  bond covers the price.
- **`updateListing(id, price, window, active)`**: seller only (`NotSeller`). Changes the price, the window and
  whether it's for sale. The **title never changes**, so a payment link always sells what it said it sells.

### Orders

**`placeOrder(listingId, price, window, salt, codeHash)`** is the heart of Fides. In order, it checks:

1. The listing exists (`UnknownListing`) and is active (`ListingInactive`).
2. **`price` and `window` equal the listing's current values**, otherwise `TermsChanged`. The buyer's wallet
   sends the price they saw. If the seller raised the price while the buyer's transaction was waiting, the
   order fails instead of charging more.
3. The buyer isn't the seller (`OwnListing`), `codeHash` isn't zero (`BadCodeHash`), and that code hash has
   never been used by any order (`CodeUsed`). One code, one order, forever: otherwise a retried checkout could
   create two orders with the same code, and revealing it for one would deliver both.
4. **The coverage rule:** the seller's free bond must be at least the price, otherwise
   `NotCovered(free, price)`. This is the one rule that makes Fides work: the total of all open orders can never
   be more than the bond, so every open order is fully backed.

Then it changes the state: `locked += price`, `volume += price`, `open += 1`, and stores the order with its
deadline (`now + window`). Last, it moves the money **straight from the buyer**:

- `price − fee` goes to the **seller** right away. The seller is paid at checkout, not later.
- `fee = price × 1 %`, rounded down, goes to the **treasury**. A fee that rounds to 0 isn't sent.

Fides itself keeps nothing from the order. What protects the buyer is the seller's bond that got locked.

### Closing an order

An open order ends in exactly one of three ways.

- **`confirmDelivery(orderId, code)`**: anyone may call it. It checks that `keccak256(code)` equals the stored
  `codeHash` (`WrongCode` otherwise). The order becomes **Delivered**: its amount is unlocked (`locked −= amount`)
  and `delivered += 1`. No money moves. The seller was paid at checkout; delivery just frees their bond again.
  - *Why anyone may submit:* only the buyer knows the code until they show it. Whoever holds the code (the
    seller, a rider, or our relayer) proves the buyer handed it over. Limiting it to the seller would force
    every rider to have the seller's wallet.
  - *Why it still works after the deadline:* if the seller was late but the buyer still wants the item, the buyer
    just shows the code and the order completes. The deadline only opens the right to claim; it doesn't force one.
- **`confirmReceived(orderId)`**: the buyer's own "I received it" button, for parcels with no rider to scan.
  Buyer only (`NotBuyer`). Same effect as a delivery.
- **`claim(orderId)`**: buyer only, and only when `now > deadline` (`TooEarly(deadline)` otherwise). The order
  becomes **Claimed**: the amount leaves the seller's bond (`bond −= amount`, `locked −= amount`), the buyer is
  sent the full price, and `claimed += 1` goes on the seller's public record.
- **`refund(orderId)`**: seller only. The same money flow as a claim, but counted as `refunded`. A seller who can't
  deliver can refund early, which looks better on their record than a claim and frees their capacity at once.

Every close function first checks the order exists (`UnknownOrder`) and is still Open (`NotOpen`), so an order
can never be closed twice.

### Reads

QIE has no Multicall3 contract, so Fides has its own batch reads: `getSeller` (record, free bond and profile in
one call), `getListing`, `listingsOf`, `getOrders(ids[])`, and `ordersOfSeller` / `ordersOfBuyer`, which page
through a seller's or buyer's orders **newest first**. Unknown IDs come back as empty structs instead of
reverting, so one bad ID doesn't break a batch.

Each order also stores `placedBlock` and `closedBlock`. The order page uses them to find the two transaction
hashes with a `getLogs` call over a single block, instead of scanning the chain.

## The delivery code, end to end

The code is what proves delivery. It is never stored anywhere: not on the chain, not on our server.

1. **Salt.** At checkout the browser makes 32 random bytes (`crypto.getRandomValues`). This is the order key.
2. **Signature.** The buyer's wallet signs a fixed message containing the salt:
   `Fides delivery code / Order key: 0x… / Signing is free and moves no money… / If any site other than Fides
   checkout or your own Fides order page asks you to sign this, it is trying to steal your order.` It's a free
   `personal_sign` prompt, not a transaction. The last line warns buyers about phishing sites that ask for the
   same signature.
3. **10 bytes.** The code is the first 10 bytes (80 bits) of `keccak256(signature)`. The signature is normalised
   first (some wallets write the last byte `v` as 0/1, others as 27/28), so every wallet gets the same code. 80 bits is about 10²⁴
   possibilities, so guessing is hopeless.
4. **Base32.** For people, the 10 bytes are written as 16 Crockford base32 characters, like
   `7V7B-XG7F-6SPD-M9KN`. Crockford's alphabet has no I, L, O or U, so typing `o` for `0` or `l` for `1` still
   works.
5. **The hash on-chain.** `placeOrder` stores the salt (public) and `keccak256(code)` (public). The code itself
   stays secret: from the hash, you can't work back to the code.
6. **The QR.** The buyer's order page shows a QR of `https://<site>/o/12#c=7V7BXG7F6SPDM9KN`. The code sits after
   the `#`, in the URL **fragment**, which browsers never send to servers, so it never lands in a server log.
7. **Scanning.** A rider scans it with a normal phone camera. The order page reads `#c=`, and the rider taps
   **Confirm delivery** (see the relayer flow below).
8. **Another device.** The buyer can show the code on any device with the same wallet: the page reads the salt
   from the chain, asks the wallet to sign the same message again, and re-derives the same code. Wallets sign
   deterministically, so the same key and message give the same signature. The page checks the result against
   `codeHash` before showing it.
9. **Fallback.** The code is also saved in the browser's `localStorage` under `fides.code.<chainId>.<salt>`, in
   case a wallet signs differently each time (rare). If neither works, the page says to open the order on the
   phone and wallet used to pay.

`web/lib/code.ts` holds this logic, and `web/lib/code.test.ts` plus `contracts/test/code-vector.test.ts` assert
the same fixed example (one signature → one code → one display string → one hash), so the browser and the
contract can never disagree.

## Request flows

### Checkout (`/pay/[listingId]`)

1. The server renders the listing and the seller's trust card from the chain.
2. The buyer connects a wallet. The page checks the network is QIE and the buyer has a little QIE for fees and
   enough QUSDC.
3. **Approve:** if the QUSDC allowance is short, the wallet approves exactly the price
   (`ensureAllowance` in `write.ts`). Nothing more, so Fides can never move extra.
4. **Create delivery code:** the free signature from the section above. The browser keeps the code and computes
   `codeHash`.
5. **Pay:** `placeOrder(listingId, price, window, salt, codeHash)`. One transaction pays the seller, pays the
   1 % fee and locks the seller's bond. The page reads the new order ID from the `OrderPlaced` event and moves
   to `/o/<id>`.

### A rider confirms through the relayer

1. The rider scans the buyer's QR, which opens `/o/12#c=CODE` with no wallet.
2. The page posts `{orderId, code}` to `POST /api/relay/confirm`.
3. The server checks, **before spending any gas**: the code's format, a rate limit (10 a minute per IP), that the
   order exists and is Open, and that `keccak256(code)` equals the order's `codeHash`.
4. Only then does our relayer wallet (`RELAYER_PRIVATE_KEY`) send `confirmDelivery`, wait for one confirmation,
   and return the transaction hash. Gas is a tiny fraction of a cent on QIE.
5. The page shows **Delivered**, and the rider hands over the item. The rule for riders is "no scan, no handover".

The relayer can't do anything a stranger couldn't: `confirmDelivery` is open to anyone with the code. If the
relayer is down, the seller confirms with their own wallet instead.

### A claim

1. The order page counts down to the deadline using the chain's time.
2. After it, the buyer sees **Claim 10.00 QUSDC** and signs `claim(orderId)`.
3. Fides takes the amount out of the seller's bond and sends it to the buyer in the same transaction. The
   seller's public record now shows one more claim.

## How the app reads the chain

- `web/lib/chain/read.ts` talks to QIE's RPC (`rpc1`, falling back to `rpc2` and `rpc3` on network errors) and
  turns contract structs into the shapes in `web/lib/types.ts`.
- `web/lib/names.ts` asks QIE's own MCP service (`mcp.qie.digital`) for `.qie` names. A reverse name is only
  trusted if it resolves back to the same address. Answers are cached for 10 minutes; failures aren't cached,
  and if the service is down the page shows the address instead.
- `GET /api/activity` shows the latest events. QIE limits `eth_getLogs` to 10,000 blocks, so it scans back in
  9,999-block chunks.
- `web/lib/chain/errors.ts` turns every contract error into a plain sentence, for example `NotCovered` →
  "This seller's bond is fully used by open orders right now…".

## The tests

Run them with `cd contracts; npx hardhat test` (and `npx hardhat coverage`). Each contract file has focused
tests: bond, listings, orders, delivery, claim/refund and the shared code vector.

The most important one is **`invariant.test.ts`**, a seeded random walk: 400 random steps over 3 sellers and 4
buyers (deposits, withdrawals, listings, orders, deliveries, receipts, claims after time travel, refunds), many
with deliberately wrong inputs. Before each step the test predicts whether it must succeed or revert, and after
every step it checks five rules that must always hold:

- **I1:** each seller's `locked` equals the sum of their open orders. The books always balance.
- **I2:** `locked ≤ bond`, so every open order is fully covered.
- **I3:** Fides's QUSDC balance equals the sum of all bonds. It holds bonds and nothing else, so no money can get
  stuck or appear from nowhere.
- **I4:** each seller's `open` counter equals their number of open orders, so the public record is honest.
- **I5:** every balance moved exactly as expected: a claim or refund pays the buyer exactly the order amount, a
  delivery moves nothing, and a reverted step moves nothing.

If a run fails, it prints its seed, so `SEED=<seed> npx hardhat test test/invariant.test.ts` replays the same walk.

The browser flow has its own test: `web/e2e/flow.ts` drives the real app in Chromium with a scripted test wallet
(seller bonds and lists, buyer pays and shows the code, a rider with no wallet confirms, a second order is claimed).

## 15 questions judges are likely to ask

1. **What if the buyer takes the item and refuses to show the code?** Then the buyer could claim after the
   deadline and get the item for free. That's why the rule is "no scan, no handover", shown in large type on the
   rider screen: the scan is the handover. Every claim stays on the chain against the buyer's address, so a
   buyer who does this repeatedly is visible. It's a known limit, written in `SECURITY.md`.
2. **What if the seller never delivers?** After the deadline the buyer claims the full price from the bond. No
   one has to approve it; the contract pays at once.
3. **How is this different from escrow?** In escrow the buyer's money waits in the middle until delivery. In
   Fides the seller is paid **at checkout**, which matters for small sellers who need the cash to buy stock. The
   buyer's protection comes from the seller's own bond instead. And it builds a public track record, which escrow
   doesn't.
4. **Why can't a seller take orders worth more than their bond?** `placeOrder` refuses any order that the free
   bond doesn't cover (`NotCovered`). The invariant test checks after every step that open orders never exceed
   the bond.
5. **Why is there no admin key or pause?** So nobody can touch bonds, including us. A key is a target and a
   reason not to trust the system. The trade-off: bugs can't be patched in place, so the contract is deliberately
   small, invariant-tested and independently reviewed, with its source verified on the explorer.
6. **Why isn't the bond priced by an oracle?** The bond, the prices and the payouts are all in QUSDC, a dollar
   stablecoin, so there's nothing to convert and no oracle risk on the money path. We use the **QIE Oracle**
   where it helps people: live QIE/USD prices at checkout, for fees and the QIEDEX swap, and on the traction page.
7. **What if a `.qie` name moves to another wallet?** The record belongs to the wallet, not the name. The name's
   page then shows the new wallet's record. Nobody can move a record onto a name they don't control.
8. **What stops spam orders that lock up a seller's bond?** Each order ties up the spammer's full price, paid to
   the seller up front, until the deadline. The seller can refund it at once to free the capacity. Honest cost:
   the 1 % fee isn't returned on a refund or claim, so each spam order costs the seller 1 % of its price.
9. **What does it cost in gas?** On QIE gas is about 1.125 gwei. Measured on the local chain: placing an order
   uses 240k to 290k gas (about 0.0003 QIE), a delivery about 49k, a claim about 68k, and deploying Fides about
   2M (about 0.002 QIE). All of it is far under a cent. The rider path costs the user nothing; our relayer pays.
10. **Where does the fee go, and can it change?** 1 % of each order goes to a treasury address fixed at deploy.
    The fee is `immutable`, capped at 2 % by the constructor, and can never be raised.
11. **Can someone guess a delivery code?** The code is 80 random bits from the buyer's signature. Guessing is
    hopeless, and every wrong guess is a failed transaction the guesser pays for. Our relayer checks the hash
    before sending, so it never spends gas on a wrong code.
12. **Is the code stored anywhere?** No. Only its hash is on-chain. The buyer's wallet re-creates it by signing
    the same message. The QR puts it after the `#` in the URL, which browsers don't send to servers. The code
    reaches our server only when the rider presses Confirm. At that moment it goes on-chain anyway, so the
    relayer learns nothing secret.
13. **What if the seller raises the price while I'm paying?** The buyer's transaction carries the price they saw.
    If it no longer matches, the order fails with `TermsChanged` instead of charging more.
14. **Why is there no database?** Everything that matters is in the contract: bonds, listings, orders and each
    seller's counts. The pages read it directly, so the record is the same for us, for other apps (through
    `/api/v1`), and for anyone reading the chain.
15. **How do you know it's secure?** The contract is small, follows checks-then-changes-then-transfers, and uses
    OpenZeppelin's `SafeERC20` and `ReentrancyGuard`. It has 45 tests, including a 400-step random invariant
    walk, and 100 % line coverage. An independent security review found three issues before launch, and all were
    fixed and tested: single-use codes, order and seller checks on scan, and a relayer timeout. Its source is
    verified on the QIE explorer, and it has no admin keys. A formal third-party audit is the next milestone,
    ahead of large merchants bonding large amounts.
