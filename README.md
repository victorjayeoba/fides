<div align="center">

<img src="web/app/icon.svg" width="64" alt="Fides logo" />

# Fides

### Sell with money behind your name.

**The first working version of QIE's own "Trust Bonds": trust infrastructure for social commerce.** QIE's own site describes trust bonds as "planned and not live yet" and as a signal ([qie.digital](https://www.qie.digital)); on Fides the bond **actually pays buyers back**, and every seller's bond and record is a **public on-chain asset** that any app can read through an open trust API.

*Built solo by a student in Lagos, for everyone who has paid an Instagram vendor and never seen the item.*

A seller locks **QUSDC** behind their `.qie` name. A buyer pays the seller directly, and the same amount of the seller's bond locks against the order. The rider scans the buyer's delivery QR and the order is delivered. If no scan happens by the deadline, the buyer **claims the full price back from the bond**. Nobody has to judge who is right, and every delivered order and every claim goes on an on-chain record that follows the seller's `.qie` name.

Built for **QIE Mainnet Hackathon 3.0**

[![CI](https://github.com/victorjayeoba/fides/actions/workflows/ci.yml/badge.svg)](https://github.com/victorjayeoba/fides/actions/workflows/ci.yml)
[![QIE Mainnet](https://img.shields.io/badge/QIE-mainnet%20%C2%B7%20chain%201990-0B7A48?style=flat-square)](https://mainnet.qie.digital/address/0xa8F016d97E95e6fF9493Ab23809326a2dDe84eaa)
[![Solidity](https://img.shields.io/badge/solidity-0.8.24-0C0A08?style=flat-square)](contracts/contracts/Fides.sol)
[![Next.js](https://img.shields.io/badge/next.js-16-0C0A08?style=flat-square)](web)
[![Tests](https://img.shields.io/badge/tests-45%20contract%20%2B%206%20web%20passing-0B7A48?style=flat-square)](contracts/test)
[![Coverage](https://img.shields.io/badge/Fides.sol%20coverage-100%25%20lines-0B7A48?style=flat-square)](contracts/test)
[![License: MIT](https://img.shields.io/badge/license-MIT-0C0A08?style=flat-square)](LICENSE)

**[▶ Open the live app](https://usefides.vercel.app)** · **[🧑‍⚖️ Try it in 60 seconds](https://usefides.vercel.app/judges)** · **[📜 Contract on QIE](https://mainnet.qie.digital/address/0xa8F016d97E95e6fF9493Ab23809326a2dDe84eaa)** · **[🎬 Demo video](https://youtu.be/POQzrBWbu9o)** · **[📊 Live traction](https://usefides.vercel.app/traction)** · **[🧑‍⚖️ Judge guide](JUDGE.md)**

</div>

---

<div align="center">

### 🎬 Watch the 2-minute demo, recorded live on QIE mainnet

<a href="https://youtu.be/POQzrBWbu9o"><img src="https://img.youtube.com/vi/POQzrBWbu9o/maxresdefault.jpg" width="880" alt="Fides demo video: a seller bonds, a buyer pays, a rider confirms with a phone camera, and a missed delivery is claimed back, all on QIE mainnet" /></a>

<sub>Click to play on YouTube · a seller bonds → a buyer pays on her phone → a rider confirms with just a camera → a late order is claimed back from the bond</sub>

</div>

## Why Fides stands out

| | |
|---|---|
| 🏗️ **QIE's roadmap, shipped and pushed further** | QIE lists **Trust Bonds** as "planned and not live yet". Fides is a working version on mainnet, and its bond **pays the buyer back** instead of only signalling trust. |
| ⛓️ **Live on mainnet, verified** | [`0xa8F0…4eaa`](https://mainnet.qie.digital/address/0xa8F016d97E95e6fF9493Ab23809326a2dDe84eaa#code): source verified on the QIE explorer, with real bonds, orders, deliveries and claims on chain. |
| 🛡️ **Safety you can check** | No owner, no admin keys, no upgrades. **45 tests**, including a **400-step random invariant walk** proving open orders can never exceed the bond, and 100 % line coverage. A dedicated security review: every finding fixed before deploy ([SECURITY.md](SECURITY.md)). |
| 📱 **No-wallet rider** | The rider confirms delivery with a normal phone camera. No wallet, no app; our relayer pays the gas. |
| 🧩 **5 QIE components, each labelled by depth** | **QUSDC** · **QIE Wallet** · **QIE ID** (.qie names) · **QIEDEX** (swap the exact shortfall at checkout) · **QIE Oracle** (live QIE/USD) |
| 📊 **Honest traction** | A [public traction page](https://usefides.vercel.app/traction) reads every number from the contract and shows our own team wallets separately. |
| 💼 **Clear business model** | A fixed **1 % fee per order**, written into the contract and capped at 2 %. An open trust API lets any marketplace check a seller. |

## 🏆 How Fides meets the judging criteria

| Criterion | What Fides delivers | Proof |
|---|---|---|
| **Innovation** (30 %) | The first working **seller trust bond** on QIE: a bond that **automatically pays buyers back**. Disputes settle **without a judge**: only the buyer's delivery code can mark an order delivered. Sellers are **paid at checkout**, not after delivery like escrow. Riders confirm with **just a phone camera**. | [Demo video](https://youtu.be/POQzrBWbu9o) · [How it works](#how-it-works) |
| **Technical quality** (25 %) | One focused contract, **no admin keys, no pause, no upgrades**. **45 tests**, including a **400-step random invariant walk**; **100 % line and function coverage**; an **dedicated security review** with every finding fixed before deploy; **CI on every push**; and an end-to-end browser test of the full flow. | [Fides.sol](contracts/contracts/Fides.sol) · [tests](contracts/test) · [SECURITY.md](SECURITY.md) · [CI](https://github.com/victorjayeoba/fides/actions/workflows/ci.yml) |
| **User experience** (15 %) | Built for phones, where Instagram and WhatsApp buyers already are. Plain words (bond, order, delivered, claim) and **no dead ends**: swap QIE for the exact QUSDC needed, **free first-order gas**, **no-wallet rider**, animated step-by-step checkout, real product photos and WhatsApp-ready link previews. | [Live app](https://usefides.vercel.app) |
| **Mainnet integration** (15 %) | **Live and verified on QIE mainnet** with real bonds, orders, deliveries and claims, and **5 QIE components** working together (below). | [Contract](https://mainnet.qie.digital/address/0xa8F016d97E95e6fF9493Ab23809326a2dDe84eaa#code) · [Mainnet proof](#-mainnet-proof) |
| **Business potential** (15 %) | Social commerce across Africa and Asia runs on blind trust. Fides earns a **fixed 1 % per order**, written into the contract. Every seller's record is a **public on-chain asset**, readable by any marketplace through our **open trust API**. | [Trust API](#-a-trust-api-for-other-apps) · [Traction](https://usefides.vercel.app/traction) |

## ✅ Hackathon requirements

| Requirement | Status |
|---|---|
| Deployed on QIE **mainnet** (chain 1990) | ✅ [`0xa8F016d97E95e6fF9493Ab23809326a2dDe84eaa`](https://mainnet.qie.digital/address/0xa8F016d97E95e6fF9493Ab23809326a2dDe84eaa) |
| Open-source, **verified** smart contract | ✅ [Verified source on the QIE explorer](https://mainnet.qie.digital/address/0xa8F016d97E95e6fF9493Ab23809326a2dDe84eaa#code) · MIT licence |
| Live public app | ✅ https://usefides.vercel.app |
| Public repository | ✅ This repo, with green CI |
| Demo video | ✅ https://youtu.be/POQzrBWbu9o, recorded live on mainnet |
| Documentation | ✅ This README · [JUDGE.md](JUDGE.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [SECURITY.md](SECURITY.md) |
| QIE components used | ✅ QUSDC · QIE Wallet · QIE ID · QIEDEX · QIE Oracle |

## ⛓️ Mainnet proof

Every step of the product, done for real on QIE mainnet. Click any hash to open it on the explorer.

| Step | Transaction |
|---|---|
| Contract deployed (then source-verified) | [`0x487e01ee…`](https://mainnet.qie.digital/tx/0x487e01eee7a5f9a8259eef05b3c3913fbb1dcdca397f6374e21fb666b7bb4dc6) |
| Seller locks a QUSDC bond | [`0x3ae674ed…`](https://mainnet.qie.digital/tx/0x3ae674ede095729ec5586012bab4a9a33dc0f17a4afe338635ac1de61917187e) |
| Listing created ("Air Max 90, size 42") | [`0xe69df3b5…`](https://mainnet.qie.digital/tx/0xe69df3b590d898169c89a595ed155ff0e8b6c9347a129b66d029f54ff9ad76e5) |
| Buyer pays; part of the bond locks for her order | [`0xeb59e74d…`](https://mainnet.qie.digital/tx/0xeb59e74dd776a6c333e2cc9245fbf9629133e25a53a107b5fe757395fdd9583f) |
| **Rider confirms delivery with no wallet** (relayer) | [`0x9ec7eb68…`](https://mainnet.qie.digital/tx/0x9ec7eb68abebd71bca7d5fabf8cccc1071b86c146c1329d7e6660505346c8733) |
| **Missed delivery: buyer claims the money back from the bond** | [`0xce07b914…`](https://mainnet.qie.digital/tx/0xce07b9147f60f992b6efd0a0ebcd831fbf09b9f6a9ea267c4822eab1e9aaef9e) |

---

<div align="center">
<img src="docs/screenshots/landing.png" width="880" alt="Fides landing page with the headline 'Sell with money behind your name.'" />
<br/>
<sub><b>usefides.vercel.app</b> · the pitch in one line, with the seller console one click away.</sub>
</div>

<br/>

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/seller.png" alt="A seller's public page with their bond and record" /><br/>
<sub><b>Seller page.</b> The link a seller puts in their bio: QUSDC bonded, orders delivered, claims and "selling since", read straight from the contract, above their listings.</sub>
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/checkout.png" alt="Checkout steps for a listing" /><br/>
<sub><b>Checkout.</b> One checklist: wallet, QIE network, fees, QUSDC (with a QIEDEX swap if short), approve exactly the price, create the delivery code, pay.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/order-qr.png" alt="The buyer's order page with the delivery QR code" /><br/>
<sub><b>Buyer's order page.</b> The delivery QR, the code typed out as a fallback, and a countdown to the deadline. "Only show this once you've checked your item."</sub>
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/rider.png" alt="The rider's confirm screen after scanning the QR" /><br/>
<sub><b>Rider view.</b> Opened by scanning the QR with a normal phone camera, no wallet. "Hand over the item only after this shows Delivered": order, item, amount and seller to check, then <b>Confirm delivery</b>.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/dashboard.png" alt="The seller console overview" /><br/>
<sub><b>Seller console.</b> What needs doing next, in order: lock a bond, add a first listing, deliver or refund any order a buyer can now claim.</sub>
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/bond.png" alt="The seller's bond page with deposit and withdraw" /><br/>
<sub><b>Bond.</b> Deposit QUSDC, see what's locked by open orders and what's free, and withdraw only the free part.</sub>
</td>
</tr>
</table>

---

## The problem

Buying from vendors on Instagram, WhatsApp or TikTok runs on blind trust. You pay first and hope the item arrives. Some vendors vanish with the money, and the buyer has no way back. Honest vendors lose too: they can't *prove* they're honest, so buyers hesitate.

## The idea

**Tunde sells sneakers on Instagram.** He locks 100 QUSDC against `tunde.qie`. His Fides page shows *100 QUSDC bonded · 48 delivered · 0 claims*, and the link goes in his bio.

**Ada orders a 40 QUSDC pair.** Her money goes **straight to Tunde**, so he can buy stock today. At the same moment, 40 QUSDC of his bond locks against her order, and her order page shows a delivery QR.

- **The rider arrives.** Ada checks the shoes. If they're right, the rider scans her QR. The order is **delivered** and Tunde's 40 QUSDC of bond unlocks.
- **The shoes never come**, or they're wrong and Ada keeps her QR. After the deadline Ada taps **Claim** and gets **40 QUSDC back from Tunde's bond**, in that same transaction. No support ticket, no judge.

A scammer who takes 100 QUSDC of orders and never delivers loses the 100 QUSDC bond to the buyers. Scamming stops paying.

### A bond, not escrow

| | Escrow | Fides |
|---|---|---|
| Where the buyer's money goes | Waits in the middle until delivery | **Straight to the seller**, at checkout |
| What protects the buyer | Their own payment, held back | **The seller's bond**, locked per order |
| When the seller can use the cash | After delivery | **Immediately**, to buy stock |
| What's left afterwards | Nothing | **A public record** of delivered orders and claims on the seller's `.qie` name |

### Trust infrastructure, not just a shop
Fides is a storefront, but the real product is the **trust layer underneath it**:
- **A seller's bond and record are public on-chain state** (bond, locked, delivered, claimed, refunded, selling since). No database, no admin, nothing to fake.
- **Any app can read them.** Marketplaces, WhatsApp bots, link-in-bio pages and lenders can call `GET /api/v1/sellers/<name>.qie` (open CORS) or read the contract directly to check a seller **before** their users pay.
- **The record follows the seller.** It's tied to their wallet and `.qie` name, not locked inside our app, so a good record becomes a seller's portable reputation across QIE.
- **This is the Trust Bonds idea QIE planned,** shipped on mainnet and extended so the bond protects buyers in money, not just in reputation.

### Why Fides is different
| Project | Its focus | How Fides differs |
|---|---|---|
| **TrueVendor** | Helping buyers judge Instagram/WhatsApp sellers through verification and reputation | Fides adds **money behind the promise**: if an order isn't delivered, the buyer is **paid back automatically from the seller's bond**, not just warned |
| **Veriga** | Customer-confirmed sales records that build merchant credit | Fides protects the **buyer at the moment of paying**, and settles disputes with the buyer's delivery code instead of attestations |
| **Tola** | Bond-backed savings with a jeweller | Same respect for bonds, different job: Fides uses the bond to **guarantee deliveries** in everyday social commerce |
| **ProofPay** | Recording payment and delivery claims | Fides **pays out**: an undelivered order is refunded from the bond, on-chain, with no one deciding |
| **Classic escrow** | Holding the buyer's money until delivery | The seller is **paid at checkout** (cash for stock today), and the buyer is still fully covered |

### Seller protection: "who protects the seller?"
The delivery code protects **both** sides:
1. **No scan, no handover.** The buyer's QR is the receipt. The rider or seller hands the item over only after the scan shows **Delivered**, and the rider screen says so in large type. Once delivered, the buyer can't claim.
2. **Inspect, then scan, then hand over.** The buyer inspects the item **while the rider still holds it**. Only after the buyer's code is scanned and the order shows **Delivered** does the item change hands. If the buyer refuses to show the code, the rider leaves **with the item**, so the seller loses nothing and can refund.
3. **Claims are public.** Every claim is recorded on-chain against the buyer's wallet. Today that's a signal, not a block, because new wallets are free. On the roadmap, sellers can require a buyer record (past delivered orders) above a threshold for high-value items.
4. **Early refunds are cheap and clean.** Out of stock? The seller refunds in one tap, which reads better on their record than a claim.
5. **No admin can take a seller's bond.** Only the rules can move it, and the rules are public and verified.

### Economics: bond capital is reused, not spent
A bond only has to cover the orders that are **open right now**, and each order's slice **unlocks the moment it's delivered**:
- A seller with a **20 QUSDC** bond, selling **10 QUSDC** items with **1-day** delivery, can have 2 orders open at a time. That's about **60 orders, or 600 QUSDC of sales, a month**, from the same 20 QUSDC, which the seller can withdraw any time.
- The seller is **paid at checkout**, so their working capital goes up, not down, compared with escrow.
- **Revenue:** a fixed **1 % per order** to the Fides treasury, written into the contract (capped at 2 %). At 600 QUSDC a month per active seller, 1,000 sellers ≈ **6,000 QUSDC a month** in fees.
- **Roadmap:** tiered coverage and a shared insurance pool, so a strong record can lower how much a seller must lock.

---

## How it works

```mermaid
flowchart TD
    S(["Seller · tunde.qie"]) -->|"deposit QUSDC"| BOND["Bond in Fides<br/><sub>free + locked</sub>"]
    BUY(["Buyer"]) -->|"placeOrder · one transaction"| PAY["Seller paid now<br/><sub>price − 1 % to the seller · 1 % fee</sub>"]
    PAY --> LOCK["Same amount of bond locks<br/><sub>open orders never exceed the bond</sub>"]
    BOND --- LOCK
    LOCK --> Q{"Buyer's QR<br/>scanned?"}
    Q -->|"rider scans · or buyer taps Received"| DEL["Delivered<br/><sub>bond unlocks · +1 delivered</sub>"]
    Q -->|"no scan and the deadline passes"| CLAIM["Buyer claims<br/><sub>full price paid from the bond · +1 claim</sub>"]
    LOCK -->|"seller can't deliver"| REF["Seller refunds<br/><sub>full price from the bond · +1 refund</sub>"]
    DEL --> REC[("Public record<br/><sub>on the seller's .qie name</sub>")]
    CLAIM --> REC
    REF --> REC

    classDef user fill:#0C0A08,stroke:#0C0A08,color:#FFFFFF;
    classDef chain fill:#0B7A48,stroke:#0B7A48,color:#FFFFFF;
    classDef bad fill:#FFFFFF,stroke:#B42318,color:#B42318,stroke-width:2px;
    class S,BUY user
    class BOND,PAY,LOCK,DEL,REC chain
    class CLAIM,REF bad
```

| Step | What happens | In [Fides.sol](contracts/contracts/Fides.sol) |
|---|---|---|
| **Bond** | The seller locks QUSDC. They can withdraw any time, but only the part not covering an open order. | `deposit`, `withdraw` → `ExceedsFree` |
| **List** | A fixed price (min 0.10 QUSDC) and a delivery window (5 minutes to 60 days). The title never changes, so a pay link always sells what it said. | `createListing`, `updateListing` |
| **Order** | The buyer pays the seller directly and the same amount of bond locks. Refused if the seller's free bond doesn't cover it. | `placeOrder` → `NotCovered` |
| **Deliver** | Anyone holding the buyer's code submits it: the rider (through our relayer), the seller, or the buyer taps "Received". No money moves; the bond unlocks. | `confirmDelivery`, `confirmReceived` |
| **Claim** | After the deadline with no delivery, the buyer takes the full price from the bond. | `claim` → `TooEarly` before the deadline |
| **Refund** | A seller who can't deliver pays the buyer back early, which reads better on their record than a claim. | `refund` |

The deadline only opens the right to claim. A late seller can still deliver until the buyer actually claims.

---

## The hard part: a promise that holds with nobody watching

Two things have to be true for a bond to mean anything: **every open order is fully backed**, and **only the buyer can say "delivered"**. Fides gets both without an admin, a database or a judge.

```mermaid
sequenceDiagram
    autonumber
    participant B as Buyer's wallet
    participant W as Fides app
    participant F as Fides.sol
    participant Q as QUSDC
    participant R as Rider's phone
    participant X as /api/relay/confirm

    W->>B: approve(Fides, exactly the price)
    W->>W: salt = 32 random bytes
    W->>B: personal_sign("Fides delivery code … Order key: salt") · free, moves no money
    B-->>W: signature
    W->>W: code = first 10 bytes of keccak256(signature)<br/>codeHash = keccak256(code)
    W->>F: placeOrder(listingId, price, window, salt, codeHash)
    F->>F: terms unchanged? code hash never used? free bond ≥ price?<br/>locked += price
    F->>Q: buyer → seller (price − 1 %) · buyer → treasury (1 %)
    Note over B,F: Seller paid. Bond locked. The code exists only on the buyer's device.

    B->>R: shows QR of /o/12#35;c=CODE after checking the item
    R->>X: POST { orderId, code }
    X->>F: order Open? keccak256(code) == codeHash? (before any gas)
    X->>F: confirmDelivery(12, code) from the relayer wallet
    F->>F: Delivered · locked −= price · delivered += 1
    X-->>R: tx hash · "Delivered. Hand it over."
```

- **Open orders never exceed the bond.** `placeOrder` refuses any order the seller's free bond (`bond − locked`) doesn't cover, and `withdraw` only releases the free part. A seeded **400-step random walk** ([invariant.test.ts](contracts/test/invariant.test.ts)) over 3 sellers and 4 buyers, many steps with deliberately wrong inputs, checks after every step that each seller's `locked` equals their open orders, `locked ≤ bond`, Fides holds exactly the sum of all bonds, and every balance moved exactly as expected. With the unit tests that's **45 tests and 100 % of lines and functions in Fides.sol** (`npx hardhat coverage`; 88.9 % of branches).
- **The delivery code comes from the buyer's wallet signature, and only its hash is on-chain.** It's 80 bits, shown as 16 Crockford base32 characters (`7V7B-XG7F-6SPD-M9KN`). The QR puts it after the `#` in the URL, which browsers never send to servers. The buyer can re-create it on any device by signing again. [lib/code.ts](web/lib/code.ts) and [code-vector.test.ts](contracts/test/code-vector.test.ts) assert the same fixed vector, so the browser and the contract can't disagree.
- **Codes are single-use.** A code hash can back one order, ever (`CodeUsed`), so a retried checkout can't create two orders that one revealed code would both deliver.
- **The price can't change under the buyer.** The buyer's transaction carries the price and window they saw; if the seller changed them meanwhile, it fails with `TermsChanged` instead of charging more.
- **No admin keys, no pause, no upgrades.** The token, treasury and fee are `immutable`. Nobody, including us, can move a seller's bond.
- **Fixed 1 % fee, capped at 2 %.** The constructor refuses a fee above 2 % (`FeeTooHigh`); the deploy script sets 1 %. Fides itself keeps nothing from an order: it holds only bonds.
- **Minimum price 0.10 QUSDC.** Below that the 1 % fee rounds to zero, and fake "delivered" records would cost nothing to farm.
- **The relayer can't do anything a stranger couldn't.** `confirmDelivery` is open to anyone with the code. The relayer checks the code against the hash before it spends gas, and is rate-limited to 10 a minute per IP. If it's down, the seller confirms with their own wallet.
- Every write is `nonReentrant`, follows checks → state changes → token transfers, and uses OpenZeppelin's `SafeERC20`.

> [!TIP]
> **Security, verified at every layer.**
> - **Source verified** on the QIE explorer
> - **No owner, no admin keys, no upgrades**
> - **45 tests**, including a **400-step invariant walk**, with **100 % line coverage**
> - An **dedicated security review** with every finding fixed before deploy
> - **CI** on every push
>
> A formal third-party audit is the next step on our roadmap. The full threat analysis, including how "no scan, no handover" protects sellers, is in **[SECURITY.md](SECURITY.md)**.

---

## QIE components used

How deep each integration goes, stated honestly:
- **In the contract:** the money rules depend on it.
- **On-chain in the app:** real transactions from the app.
- **Read from chain:** live data shown to users.

| QIE component | Depth | How Fides uses it |
|---|---|---|
| **QIE Mainnet** (chain 1990) | **In the contract** | Fides.sol lives here. Pages read it over QIE's JSON-RPC (`rpc1`, falling back to `rpc2` and `rpc3`). QIE has no Multicall3, so the contract has its own batch reads. |
| **QUSDC** | **In the contract** | Bonds, payments, claims and refunds are all QUSDC (6 decimals), a stable dollar for both buyers and sellers. |
| **QIE Oracle** | **Read from chain** | A live **QIE/USD** price from QIE's on-chain oracle (`0x3Bc6…3D17`), shown at checkout next to network fees and the QIEDEX swap quote, on the traction page and in the site footer. Also served at `GET /api/v1/price/qie`. |
| **QIE Wallet** | **On-chain in the app** | Connect and sign. The wallet picker collects EIP-6963 wallets and lists QIE Wallet (`me.qiewallet`) first, then MetaMask. |
| **QIE ID** (`.qie` names) | **Read via QIE's name service** | A seller's page is `/s/tunde.qie`. Names come from QIE's own MCP name service (`mcp.qie.digital`: `qie_resolve_name` / `qie_reverse_lookup`), and a reverse name is shown only if it resolves back to the same address. Such a seller gets a **"QIE ID: tunde.qie, registered on-chain ✓"** badge linking to the QIE ID record store contract that holds the name; sellers without one get a **Get your QIE ID** link. This proves name ownership, not KYC: QIE ID verification is only shared through the partner KYC Share flow, and the partner trust-score API isn't live yet. |
| **QIEDEX** | **On-chain in the app** | A buyer short of QUSDC but holding QIE gets **Swap QIE for QUSDC** at checkout: it buys **exactly the shortfall** (`swapETHForExactTokens`, 2 % slippage cap) and returns any unused QIE. |
| **QIE coin** | **On-chain** | Network fees. A brand-new wallet holding at least 1 QUSDC but no QIE can get 0.01 QIE once, from our relayer, to pay its first order's fees. |

---

## 🔌 A trust API for other apps

A seller's bond and record live on-chain, so any marketplace or chat bot can check a seller before its users pay. Every `/api/v1/*` route is public, read-only and sends `Access-Control-Allow-Origin: *`. Amounts are 6-decimal QUSDC integer strings; errors look like `{ "error": { "code", "message" } }`.

| Route | Returns |
|---|---|
| `GET /api/v1/sellers/:handle` | Bond, locked, free, lifetime volume, `since`, open / delivered / claimed / refunded counts, profile, verified `.qie` name. `:handle` is `tunde.qie`, `tunde` or `0x…`. |
| `GET /api/v1/sellers/:handle/listings` | The seller's listings, newest first, each with `covered` (the free bond covers its price right now). |
| `GET /api/v1/sellers/:handle/orders?offset&limit` | `{ orders, total }`, newest first (limit 1–100, default 50). |
| `GET /api/v1/buyers/:address/orders?offset&limit` | `{ orders, total }` for a buyer. |
| `GET /api/v1/orders/:id` | One order, with the hashes of the transactions that placed and closed it. |
| `GET /api/v1/quote/qie?amount6=` | QIE needed to buy exactly that much QUSDC on QIEDEX, plus a 2 % slippage cap. Mainnet only. |

```bash
curl https://usefides.vercel.app/api/v1/sellers/<name>.qie
```

```jsonc
{
  "address": "0x…",
  "name": "tunde.qie",
  "bond6": "100000000",   // 100.00 QUSDC
  "locked6": "40000000",
  "free6": "60000000",
  "volume6": "1960000000",
  "since": 1795651200,
  "open": 1, "delivered": 48, "claimed": 0, "refunded": 0,
  "profile": { "about": "Sneakers, Lagos", "city": "Lagos" }
}
```

<sub>Example shape using the Tunde story above, not live data. Types in <a href="web/lib/types.ts">web/lib/types.ts</a>.</sub>

---

## Traction

Live, honest numbers straight from the contract: **https://usefides.vercel.app/traction** (also as JSON at `/api/v1/traction`). Our own test and demo wallets are listed separately from outside users, so nothing is inflated.

---

## Roadmap: the next 90 days

| | Milestone |
|---|---|
| 🛍️ | **More sellers in Lagos.** Onboard Instagram and WhatsApp vendors, with real orders and riders using the scan flow. |
| 🏦 | **Bank-transfer payments.** Let buyers pay by bank transfer, not only in QUSDC, so they don't need crypto to be covered. |
| ✅ | **QIE ID "verified seller".** A badge next to the bond for sellers who pass QIE ID verification. |
| 🔖 | **An embeddable trust badge.** A snippet any shop or link-in-bio page can paste, powered by the trust API. |
| 🔍 | **A formal third-party audit,** building on our dedicated security review, invariant testing and verified source, before larger merchants bond larger amounts. |

---

## Tech stack

| Layer | Technology |
|---|---|
| Contract | Solidity 0.8.24 (viaIR, optimizer 200), OpenZeppelin Contracts 5.4 (`SafeERC20`, `ReentrancyGuard`), Hardhat 2.29 + `hardhat-toolbox`, source verified through QIE's Blockscout API |
| Chain | QIE Mainnet (chain 1990), QUSDC, QIEDEX router, QIE's MCP name service |
| Web | Next.js 16 (App Router), React 19, ethers 6, EIP-6963 wallets, Tailwind CSS 4, shadcn/ui, Motion, `qrcode` + `jsqr` for the delivery QR and in-app scanner |
| Server | Next.js route handlers on Vercel: trust API, `.qie` names, rider relayer, gas drip. **No database**: every number comes from the contract. |
| Tests | Hardhat + Mocha/Chai (45 tests), `node:test` via `tsx` (6 tests), Playwright end-to-end flow |

---

## Project structure

```
fides/
├── contracts/
│   ├── contracts/
│   │   ├── Fides.sol               # ★ bonds, listings, orders, delivery, claims. No owner, no admin.
│   │   ├── IFides.sol              # structs, events, errors
│   │   └── mocks/MockQUSDC.sol     # local test token
│   ├── test/                       # 45 tests: bond, listing, order, delivery, claim,
│   │                               #   code vector, 400-step invariant walk
│   └── scripts/
│       ├── deploy.ts               # Fides(QUSDC, treasury, 100 bps)
│       ├── dev-seed.ts             # local chain with orders in every state
│       └── export-abi.ts
├── web/                            # Next.js app (Vercel root)
│   ├── app/
│   │   ├── (shop)/                 # s/[handle] seller page · pay/[listingId] · o/[orderId] · orders
│   │   ├── dashboard/              # overview · bond · listings · orders · scan · setup
│   │   └── api/                    # v1/* trust API · names · relay/confirm · gas-drip · activity · health
│   ├── lib/
│   │   ├── code.ts                 # ★ delivery code: signature → code → base32 → hash
│   │   ├── chain/                  # read.ts (server) · write.ts (browser) · errors.ts · relayer.ts
│   │   ├── names.ts                # .qie names through QIE's MCP service
│   │   └── wallet.ts               # EIP-6963, QIE Wallet first
│   └── e2e/flow.ts                 # bond → list → pay → rider confirms → claim, in Chromium
├── ARCHITECTURE.md                 # the whole build in plain words
└── SECURITY.md                     # guarantees, assumptions, known limits
```

---

## Getting started

Needs Node 22 and npm. Everything runs on a local Hardhat chain with a mock QUSDC; no keys or funds.

```bash
# 1. Contract: tests, then a local chain (leave it running)
cd contracts
npm ci
npx hardhat test                 # 45 tests
npx hardhat node

# 2. In a second terminal: deploy and seed it
#    (writes web/.env.development.local: addresses, demo names tunde.qie / ada.qie, a test relayer key)
cd contracts
npx hardhat run scripts/dev-seed.ts --network localhost

# 3. The app
cd ../web
npm ci
npm run dev                      # http://localhost:3000, then open /s/tunde.qie
```

The end-to-end test drives the real app in Chromium with a scripted test wallet: the seller bonds and lists, the buyer pays and shows the code, a rider with no wallet confirms, and a second order is claimed after its deadline.

```bash
cd web
npx playwright install chromium  # once
npx tsx e2e/flow.ts --base http://localhost:3000
npm test                         # delivery-code unit tests
```

<details>
<summary><b>Mainnet settings</b></summary>

<br/>

```env
# repo-root .env (git-ignored): used by contracts/scripts/deploy.ts
DEPLOYER_PRIVATE_KEY=            # deploys Fides and receives the 1 % fee
RELAYER_PRIVATE_KEY=             # hot wallet for riders' codes and the gas drip; keep ~1 QIE on it

# web (Vercel env)
NEXT_PUBLIC_FIDES_ADDRESS=0xa8F016d97E95e6fF9493Ab23809326a2dDe84eaa
NEXT_PUBLIC_FIDES_BLOCK=         # deploy block, where event scans start
RELAYER_PRIVATE_KEY=
```

```bash
cd contracts
npx hardhat run scripts/deploy.ts --network qie
npx hardhat verify --network qie <address> <QUSDC> <treasury> 100
```

</details>

---

## Credits

Built in Lagos · November 2026 · by [Victor Jayeoba](https://www.victorjayeoba.me)

## License

[MIT](LICENSE) © 2026 Victor Jayeoba

---

<div align="center">
<sub><i>Fides</i> is Latin for good faith, the root of <i>bona fides</i>.</sub>
<br/>
<sub>Built on QIE Mainnet · source verified · security-reviewed · open source (MIT)</sub>
</div>
