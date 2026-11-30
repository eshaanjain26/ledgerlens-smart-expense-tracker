# LedgerLens — Smart Expense Tracker (Pilot)

Professional-grade expense intelligence: receipt itemization, tax tracking, budgets, spending behaviour, returns, discounts, and drill-down analytics by item, category, store and time.

**Live demo:** GitHub Pages (static pilot) — data stays in your browser (localStorage). See `ARCHITECTURE.md` for the production system.

## Pilot features (working in this repo)
- Paste a receipt → auto-itemize lines, classify categories, separate tax & discounts
- Deduplication (store + date + total + items fingerprint) — duplicate imports blocked
- Returns as negative lines adjust category totals
- Drill-down: click any receipt for line items; category & store breakdowns
- Ask-your-spending search: “how much on milk / Costco / eggs?”
- Tax Center: YTD tax paid, deduction-ready grouping
- Smart insights: repeat buys, discount rate, store concentration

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
