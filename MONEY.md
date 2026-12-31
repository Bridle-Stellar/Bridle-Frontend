# Money Handling Rule

All monetary amounts, balances, caps, fees, and token quantities in `Bridle-Frontend` **must** be parsed, compared, and formatted using `decimal.js` (`src/lib/decimal.ts`), never `Number()` or `parseFloat()`.

## Automated Enforcement

`src/lib/moneyGuard.test.ts` scans non-test `.ts` / `.tsx` files under `src/` for `Number(` and `parseFloat(` calls:
- **Allowlist:** Non-money numeric conversions (e.g., pagination or layout values) can be explicitly allowlisted in `NON_MONEY_ALLOWLIST` or annotated inline with `// money-guard-allow`.
