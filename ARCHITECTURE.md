# Architecture

## Why GitHub Pages is demo-only
GitHub Pages serves static files. It cannot safely hold API keys, run OCR/LLM extraction, poll Gmail, or sync Plaid/card feeds. The Pages build is therefore a fully interactive front-end pilot with browser-local data.

## Production architecture
- **Client:** React/Next.js web + React Native mobile, receipt camera capture
- **API backend:** Auth (passkeys/OAuth), receipt service, transaction service, analytics service
- **AI pipeline:** OCR (document AI) → LLM structured extraction (store, date, line items, tax, discounts, payment method) → category/SKU normalization → confidence scoring → user correction loop that retrains rules
- **Ingestion:** Gmail API (receipts), Plaid (read-only card/bank transactions), CSV/manual
- **Dedupe engine:** exact fingerprint + fuzzy match (merchant, amount ± tolerance, date window, line-item overlap) across receipt/email/statement; returns matched to original items
- **Data:** Postgres (transactions, line items, tax lots), object storage (receipt images, encrypted), warehouse for analytics
- **Tax engine:** jurisdiction rules, deductible categories, year-end exports
- **Security:** encryption at rest/in transit, read-only financial connections, audit logs, SOC 2 roadmap, GDPR/CCPA export & delete

## Muse pilot vs production
The Muse Space pilot proves UX, data model and analytics. Production replaces browser-local storage and rule-based parsing with the backend + AI pipeline above, with the user's own accounts and keys.
