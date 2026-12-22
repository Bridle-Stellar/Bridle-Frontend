# Environment Variables

All runtime and build-time configuration for Bridle Frontend uses `VITE_*` environment variables. Because Vite inlines `VITE_*` values into the client bundle at build time, **every value set here is visible to anyone who can load the dashboard**.

Copy [`.env.example`](../.env.example) to `.env` for local development. [`.env.demo`](../.env.demo) is loaded automatically by `vite --mode demo` (`npm run dev:demo` and `npm run build:demo`).

## Reference

| Variable | Source | Default | Effect |
| --- | --- | --- | --- |
| `VITE_BRIDLE_API_URL` | `.env.example` | `http://localhost:8000` | Base URL of the Bridle Backend instance (trailing slashes are stripped). Also added to `connect-src` in the production Content-Security-Policy (ignored in demo builds). |
| `VITE_BRIDLE_API_KEY` | `.env.example` | `""` (empty) | Bridle Backend v0.2+ API key, sent in the `X-API-Key` header for transaction history (`/transactions/*`). Leave empty for v0.1 backends. Built into the JavaScript bundle — use a dashboard-only key and do not deploy a build containing a key to a public URL. |
| `VITE_SOROBAN_RPC_URL` | `.env.example` | `https://soroban-testnet.stellar.org` | Soroban RPC endpoint used to submit signed policy-change transactions after Freighter signs them. Must match Bridle Backend's `SOROBAN_RPC_URL`. Also added to `connect-src` in the production CSP (ignored in demo builds). |
| `VITE_STELLAR_NETWORK_PASSPHRASE` | `.env.example` | `Test SDF Network ; September 2015` | Expected Stellar network passphrase (`Networks.TESTNET` by default). Controls the header network badge and blocks signing with a "wrong network" warning if Freighter or a backend-built transaction is on a different network. Must match Bridle Backend's `NETWORK_PASSPHRASE`. |
| `VITE_TOKEN_DECIMALS` | `.env.example` | *(unset)* | Optional JSON object mapping SEP-41 token contract IDs to decimal places (e.g. `{"C...":7}`). Native XLM (7 decimals) is built in. Unlisted tokens are shown in raw on-chain units with an "unknown token, decimals unverified" badge, and policy edits in them are blocked. |
| `VITE_DEMO_MODE` | `.env.demo` | `false` (`true` in `.env.demo`) | Build-time flag (`__BRIDLE_DEMO_MODE__`). When set to `true`, serves all backend requests from the in-memory mock (`src/demo/mockBackend.ts`), connects a fixed demo wallet instead of Freighter, applies policy changes locally without signing or submitting, renders a permanent "Demo data" banner, and restricts CSP `connect-src` to `'self'`. |
| `VITE_BASE_PATH` | `vite.config.ts` | `/` | Optional Vite `base` public path for hosting the app under a subpath (for example `/Bridle-Frontend/` on GitHub Pages). |
