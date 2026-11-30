# LedgerLens — Smart Expense Tracker (Pilot)

Professional-grade expense intelligence: receipt itemization, tax tracking, budgets, spending behaviour, returns, discounts, and drill-down analytics by item, category, store and time.

**Live demo:** GitHub Pages (static pilot) — data stays in your browser (localStorage). See `ARCHITECTURE.md` for the production system.

## Tax engine (v3.1)
- Captures **every** tax/fee component as its own line: sales tax, utility tax, franchise fees, regulatory/recovery fees, state/county/city tax, 911 fees, surcharges — utility bills included
- **AI reconciliation:** if a document's total exceeds items + shipping − discounts, the difference is derived as tax and marked *Estimated*; captured tax is validated against the expected tax for your purchase location (state + county/city combined rate, editable in the Tax Center; default Lake Stevens, WA 9.3%)
- Tax Center drills down by tax type, separates captured vs estimated tax, and flags invoices whose captured tax varies from the location expectation for review

## v3 (2026-11-30)
- **Timeline filters** drive the whole app (dashboard, insights, drill-down, exports); export filtered transactions CSV, line-items CSV, or a full JSON backup, and import a JSON backup back in (deduped)
- **Historical Gmail import**: choose 30 days to 5 years and up to 500 messages; merchant-specific searches (Apple, Amazon, Temu, Macy's, Kohl's, Uber, DoorDash, Costco, Target, Walmart + MacBook/Studio invoice search) plus generic alert/receipt searches, with pagination
- **Full-body itemization**: Gmail messages are read in full (not snippets) and order/invoice emails are split into their actual line items, tax and shipping — so a MacBook Pro invoice or an Amazon order lands as items, not a mystery total
- **Drillable insights**: month trend, largest category, repeat buys, average transaction, top items, biggest transactions — clicking any category, store, item or transaction opens a drill panel with its receipts, item counts, totals and averages

## Pilot features (working in this repo, v2)
- Paste a receipt → auto-itemize lines, classify categories, separate tax & discounts
- **Refunds / returns as first-class receipts: negative totals are accepted, stored signed, and net against the original store, category, item and tax totals (optionally linked to the receipt they offset)**
- Deduplication (store + date + signed total + items fingerprint) — duplicate imports blocked
- Drill-down: click any receipt for line items; category & store breakdowns (all net of refunds)
- Ask-your-spending search: “how much on milk / Costco / eggs?” (net of refunds)
- Tax Center: net YTD tax paid (refund tax subtracted), deduction-ready grouping
- Smart insights: repeat buys, discount rate, store concentration, refunds recovered
- **Smart Import Center:**
  - **PDF import** — upload a PDF bill / invoice / receipt / statement; text is extracted in the browser with PDF.js and parsed into line items, tax and total for review before saving (scanned-image PDFs need OCR — production step)
  - **Email import** — paste or upload (.eml/.txt/.csv) credit-card alerts, bills, receipts, utility bills, invoices and payment confirmations; amounts, merchants and dates are parsed into a reviewable, deduped preview
  - **Gmail auto-pull (client-side)** — connect with your own free Google OAuth Client ID (Gmail API, read-only, token never leaves your browser): create a Google Cloud project, enable the Gmail API, create an OAuth Web client, add `https://eshaanjain26.github.io` as an Authorized JavaScript origin, paste the Client ID into the app. The app searches the last 90 days for alerts/receipts/bills/invoices/refunds, parses and dedupes them, and imports only what you approve

## Investor-ready production features (roadmap)
1. OCR + LLM receipt extraction with confidence scores and human-in-the-loop correction
2. Gmail receipt ingestion + Plaid / card feeds, fuzzy dedupe across receipt + statement + email
3. Return matching to original line items, partial refunds, restocking fees
4. Budgets per category/store, alerts, forecast to month-end, price-per-unit history per SKU
5. Split expenses (Splitwise-style), household & business workspaces, approvals (Concur-style)
6. Tax: deductible tagging, Schedule C / business categories, CPA export, TurboTax-ready CSV
7. Behavioural analytics: impulse vs planned, brand switching, inflation on your basket, subscription detection
8. Duplicate-charge, anomaly and price-hike alerts; merchant normalization; multi-currency
9. Security: bank-grade encryption, SOC 2 controls, read-only bank connections, data deletion/export

## Run locally
Open `index.html` or serve: `python3 -m http.server`
