<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo.svg" width="96" height="96" alt="Twinledger logo: an open book, left page filled, right page open">
  </picture>
</p>

<h1 align="center">Twinledger</h1>

<p align="center">
  <strong>Learn double-entry bookkeeping on the blockchain, step by step.</strong><br>
  Book a voucher, check it, approve it, publish it, then try to forge it.<br>
  Inspired by <a href="https://github.com/cardano-foundation/cf-reeve-platform">Reeve</a> and available in English and German.
</p>

<p align="center">
  <img src="docs/demo.gif" width="860" alt="Booking a voucher, importing it, giving both approvals and sliding to publish it in a new block">
</p>

## Why

Reeve connects accounting software to the Cardano blockchain. Reading its code is one way to understand it. Twinledger is the other way: it rebuilds the same flow in the browser so you can click through it, break things and see what happens.

Every page has an explanation panel that links to the matching file in the Reeve repository.

## The path of an entry

| Step | What you do | What you learn |
| --- | --- | --- |
| **Book** | Enter a voucher and watch the T-accounts change | Debit, credit, VAT, foreign currencies |
| **Check** | Import it and follow it through seven checks | Why an error belongs to the ERP or to Reeve |
| **Approve** | Give two approvals in two roles | The four-eyes principle |
| **Publish** | Slide to write a block, then fast-forward time | What becomes public, finality, rollbacks |
| **Reconcile** | Forge a voucher or a block | How tampering is found |

Accounts, the balance sheet and the income statement are always there as well.

## Screenshots

### Book
The amount comes first, the rest is one level deeper. New entries appear in blue in the T-accounts.

<img src="docs/screens/book.png" alt="Voucher form with T-accounts next to it">

### Check
Seven checks as one track. If something fails, that step is already open.

<img src="docs/screens/check.png" alt="Voucher with a missing document number, the failed check is open">

### Publish
What stays in house on the left, what goes public on the right. Account numbers never leave the house, only an event code does.

<img src="docs/screens/publish.png" alt="In-house data next to on-chain data, with a slider to publish">

### Reconcile
A voucher was raised by 500 francs after it was published. Reconciliation finds it.

<img src="docs/screens/reconcile.png" alt="Reconciliation table with one forged voucher">

<details>
<summary>More screenshots: approvals, reports, dark mode, German, phone</summary>

<br>
<table>
  <tr>
    <td width="50%"><img src="docs/screens/approve.png" alt="Two approval lists"></td>
    <td width="50%"><img src="docs/screens/reports.png" alt="Balance sheet and income statement"></td>
  </tr>
  <tr>
    <td><img src="docs/screens/book-dark.png" alt="Dark mode"></td>
    <td><img src="docs/screens/book-de.png" alt="German version"></td>
  </tr>
</table>
<p align="center">
  <img src="docs/screens/mobile-book.png" width="30%" alt="Booking on a phone">
  <img src="docs/screens/mobile-check.png" width="30%" alt="Checks on a phone">
  <img src="docs/screens/mobile-help.png" width="30%" alt="Explanations as a sheet on a phone">
</p>
</details>

## Run it

You need Node 24 or newer.

```bash
git clone https://github.com/itsFahham/twinledger.git
cd twinledger
npm install
npm run dev
```

Then open http://localhost:5190. No account, no wallet, no server. Your data stays in the browser.

```bash
npm test        # accounting engine
npm run build   # static build in dist/
```

Switch between English and German in the navigation, or open the app with `?lang=en` or `?lang=de`.

## What matches Reeve

- The order of the seven checks, the error codes and where an error comes from
- The status of an entry and its two approvals
- IDs as SHA3-256 over the same values
- The metadata format under label 1447, for transactions and reports
- Finality levels: 30 blocks for completed, 2160 for finalized
- Reconciliation against the source (ERP) and the sink (blockchain)

## What is simplified

- The blockchain is simulated in the browser. There is no wallet, no fee and no real Cardano network.
- Transaction size is measured as JSON, while Reeve measures CBOR.
- Some rules are missing, such as the transit account for journals, projects and the net-off check.
- Roles, chart of accounts and organisation are made up.

The sample organisation ID in Reeve's `onChainFormat.md` does not match the formula described there. Twinledger follows the code in `Organisation.java`.

## Project layout

```
src/engine.ts    accounting, checks, metadata, chain and reconciliation
src/seed.ts      sample data
src/i18n.ts      English and German
src/views/       one file per page
test/            tests for the engine
```

Built with React, TypeScript, Vite, Motion and GSAP. Set in Chivo.

---

Twinledger is an independent learning project. It is not an official product of the Cardano Foundation.
