# Fides: guide for judges

**Fides lets sellers lock QUSDC behind their name. If an order isn't delivered, the buyer is paid back from the bond, automatically.**

| | |
|---|---|
| Live app | https://usefides.vercel.app |
| Contract (QIE mainnet, source verified) | [`0xa8F016d97E95e6fF9493Ab23809326a2dDe84eaa`](https://mainnet.qie.digital/address/0xa8F016d97E95e6fF9493Ab23809326a2dDe84eaa#code) |
| Demo video | https://youtu.be/POQzrBWbu9o |
| Live traction (on-chain, team wallets shown separately) | https://usefides.vercel.app/traction |
| How it works, in depth | [ARCHITECTURE.md](ARCHITECTURE.md) · [SECURITY.md](SECURITY.md) |
| Track | Commerce & Real World · solo student |

## Try it in 3 minutes
Fastest: open https://usefides.vercel.app/judges on a laptop and scan with your phone. Tap **Confirm delivery** on the phone (no wallet), and the laptop flips to Delivered on QIE Mainnet.

1. Open a seller page: https://usefides.vercel.app/s/0x1Fd482c2eCa0b72F40e27A0dfFE719bE3c1d285a. You'll see the bond, the record and the listings, and no wallet is needed to look.
2. Connect QIE Wallet or MetaMask on QIE Mainnet and buy a listing. Checkout locks part of the seller's bond for your order and gives you a delivery code (QR).
   - Short of QUSDC? Checkout swaps QIE for exactly the shortfall on QIEDEX.
   - No QIE for gas? It offers free network fees.
3. Open your QR link on another phone. That's the rider's view: **Confirm delivery** works with no wallet, because our relayer pays the gas.
4. If an order isn't delivered by its deadline, the buyer taps **Claim** and is paid back from the bond.

## Each judging criterion, with its proof

### Innovation (30 %)
- **The first working version of QIE's own "Trust Bonds".** QIE's site lists them as "planned and not live yet". Fides ships them on mainnet and goes further: the bond **pays the buyer back**, where QIE's plan has it only as a reputation signal.
- **Trust infrastructure, not just a shop.** Every seller's bond and record (delivered, claimed, refunded, selling since) is **public on-chain state**. Any marketplace, bot or lender can read it through our open trust API (`/api/v1/sellers/<name>.qie`, CORS open) or straight from the contract. The record follows the seller's wallet and `.qie` name across QIE.
- **Disputes are settled without a judge.** Only the buyer's delivery code can mark an order delivered (only its hash is on-chain). With no code by the deadline, the buyer can claim.
- The seller is **paid at checkout**, not after delivery the way escrow works. Small sellers need that cash to buy stock, and the buyer is protected by the bond instead.
- **The rider needs no wallet and no app:** a normal phone camera opens the QR link, and our relayer submits the code.

### Technical quality (25 %)
- **One small contract** ([Fides.sol](contracts/contracts/Fides.sol)) with **no owner, no admin keys, no pause and no upgrades**. Nobody, including us, can touch bonds.
- **Tests:** 45 contract tests, including a **seeded 400-step invariant walk** that checks after every step that:
  - open orders never exceed the bond;
  - the contract holds exactly the sum of all bonds;
  - every balance change is exactly what the rule predicts.
  - Coverage of `Fides.sol` is 100 % of lines and functions.
  - Run them with `cd contracts; npx hardhat test`.
- **A dedicated security review** found 1 high and 2 medium issues before deployment. All are fixed and tested; the details are in [SECURITY.md](SECURITY.md).
  - Delivery codes are now single-use (`CodeUsed`).
  - The scan and rider screens check the order and the seller.
  - The relayer has a send timeout.
- **A mainnet-only bug found and fixed:** QIE's `eth_estimateGas` can come in low (a swap estimated at 134k gas ran out of gas on chain), so every wallet write and relayer send now pads gas by 50 %.
- **End-to-end browser test** ([web/e2e/flow.ts](web/e2e/flow.ts)) drives the real UI: bond → list → pay with code → rider confirms → claim.

### User experience (15 %)
- Every buyer page is built for phones: buyers arrive from Instagram and WhatsApp links.
- Plain words throughout (bond, order, delivered, claim) and plain-English error sentences for every contract error.
- **No dead ends:** a buyer with QIE but not enough QUSDC can swap on QIEDEX inside checkout, a new buyer with no gas gets free fees, and a rider needs no wallet.
- Seller pages have link previews for WhatsApp and Instagram showing the bond and record.

### Mainnet integration (15 %)
| QIE component | Depth | How Fides uses it |
|---|---|---|
| **QUSDC** | **In the contract**: every bond, payment, claim and refund | Bonds and payments ([`0x3F43…5DA5`](https://mainnet.qie.digital/address/0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5)) |
| **QIE Wallet** | **On-chain in the app**: connect and sign every write | Detected first via EIP-6963 (`me.qiewallet`), then `window.qie` |
| **QIE ID (`.qie` names)** | **Read via QIE's name service** | Seller pages at `/s/<name>.qie`, resolved and reverse-checked through QIE's own MCP name service. A **"QIE ID: name.qie, registered on-chain ✓"** badge appears only when the name round-trips to the seller's wallet, and links to the QIE ID record contract. KYC verification isn't readable by third parties yet (QIE's partner trust-score API is "coming December 2026"), so we don't claim it. |
| **QIEDEX** | **On-chain in the app**: real swap transactions | Checkout swaps QIE for exactly the QUSDC a buyer is short (`swapETHForExactTokens`) |
| **QIE Oracle** | **Read from chain**: live price shown to users | QIE/USD price shown at checkout and on the traction page |

**Mainnet transactions** (explorer links):
- Deploy: [`0x487e01ee…`](https://mainnet.qie.digital/tx/0x487e01eee7a5f9a8259eef05b3c3913fbb1dcdca397f6374e21fb666b7bb4dc6)
- Seller bonds 5 QUSDC: [`0x3ae674ed…`](https://mainnet.qie.digital/tx/0x3ae674ede095729ec5586012bab4a9a33dc0f17a4afe338635ac1de61917187e)
- Listing created: [`0xe69df3b5…`](https://mainnet.qie.digital/tx/0xe69df3b590d898169c89a595ed155ff0e8b6c9347a129b66d029f54ff9ad76e5)
- Order paid: [`0x29708f83…`](https://mainnet.qie.digital/tx/0x29708f836802ad6ac37a3eb42bddbb469a6e3ed41d7010261735002371fc985f)
- **Delivered by a rider with no wallet** (relayer): [`0x0a9d0a5e…`](https://mainnet.qie.digital/tx/0x0a9d0a5efe291d1f3ff6ce83c2beff3e0bef697ce4d1f39092cb980ccacbefad)
- Second order, past its deadline and claimable: [`0xee6c6bca…`](https://mainnet.qie.digital/tx/0xee6c6bcad2bc61274134b5edf69a4d234f6a0ead837e39c8bf3e54df82e5adec)

### Business potential (15 %)
- **Market:** social commerce on Instagram, WhatsApp and TikTok across Africa and Asia runs on blind trust. "What I ordered vs what I got" is a running joke because it keeps happening.
- **Revenue:** a fixed **1 % fee per order**, written into the contract (`feeBps = 100`, capped at 2 %), paid to the treasury on every sale.
- **Network effect:** each seller's bond and record lives on-chain and follows their name. Any marketplace can read it through our open **trust API** (`GET /api/v1/sellers/<name>.qie`, CORS open), a trust check other apps don't have to build.
- **Traction:** see https://usefides.vercel.app/traction. Team and demo wallets are listed separately from outside users, so nothing is inflated.

## Tough questions, answered
**How is this different from TrueVendor, Veriga, Tola or escrow?**
- Others help buyers *judge* sellers, record sales, or hold the buyer's money.
- Fides puts **the seller's money behind the promise**: an undelivered order is **paid back automatically from the bond**, and the seller is **paid at checkout**.
- Full comparison: [README → Why Fides is different](README.md#why-fides-is-different).

**Who protects the seller?**
- **No scan, no handover:** the buyer's QR is the receipt, and once it's scanned the buyer can't claim.
- **Inspect, then scan, then hand over:** the buyer inspects the item while the rider still holds it. If they won't show the code, the rider leaves with the item.
- Every claim is recorded against the buyer's wallet, so serial claimers stand out.
- No admin can take a seller's bond.
- Details: [README → Seller protection](README.md#seller-protection-who-protects-the-seller).

**Isn't locking 100 % of each order capital-heavy?**
- The bond only covers orders **open right now**, and each slice **unlocks on delivery**.
- A 20 QUSDC bond with 1-day deliveries of 10 QUSDC items supports about **60 orders, or 600 QUSDC of sales, a month**, and the seller is paid at checkout.
- Details: [README → Economics](README.md#economics-bond-capital-is-reused-not-spent).

## Security and next steps
- **Verified, reviewed, tested:** the source is verified on the QIE explorer, a dedicated security review was done with every finding fixed, there are 45 tests including a 400-step invariant walk, and CI runs on every push. A formal third-party audit is the next milestone.
- **"No scan, no handover":** the delivery code is the handover. The rider screen says so in large type, so a buyer can't take an item and later claim it wasn't delivered.
- **No database by design:** every number comes straight from the chain, so what you see is exactly what's on QIE.
