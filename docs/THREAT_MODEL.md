# Threat model

Scope: the Bridle owner dashboard in this repository (Bridle Frontend,
v0.2.0): everything that runs in the owner's browser between Bridle
Backend and Freighter. The policy contract and the relayer appear here
only where this dashboard's guarantees depend on them. They have their own
documents and their own reviews:

- Contract: [Bridle-Contract's threat model](https://github.com/Bridle-Stellar/Bridle-Contract/blob/main/docs/THREAT_MODEL.md).
- Backend (relayer and API): [Bridle-Backend](https://github.com/Bridle-Stellar/Bridle-Backend).

Status: **testnet-oriented, unaudited.** Nothing here is a claim that this
dashboard has been reviewed by a third party. Report suspected violations
of anything below through [../SECURITY.md](../SECURITY.md), not a public
issue.

## 1. What this dashboard is, in one paragraph

The dashboard is the owner's eyes and hands: it *displays* what Bridle
Backend reports (transactions, spend summary, policy snapshot) and it
*proposes* policy changes, which Bridle Backend turns into unsigned XDR
and the owner signs in Freighter. It never holds keys, never moves tokens,
and never signs anything itself — every on-chain change is the owner's own
Freighter signature on a transaction built by the backend
([../src/lib/policyTx.ts](../src/lib/policyTx.ts)). Its two security jobs
are therefore **what reaches the owner's eyes** (amounts, safety state,
rejection reasons must not mislead) and **what reaches the owner's
signature** (only a change the owner saw, named, and confirmed on the
configured network). Its single most important limit: it *consumes*
backend data, it cannot verify it against the chain.

## 2. Actors and assets

| Actor | Holds | Trusted to |
|---|---|---|
| **Owner** | The browser session; the owner key sits in Freighter, never in this code | Read what is shown and sign what they confirmed. |
| **Bridle Backend** (semi-trusted) | The transaction history, the policy snapshot, and the unsigned XDR builders (`POST /policy/*`) | Serve honest reads and build the transaction that matches the requested change. Nothing more (see F1, F6). |
| **Freighter** (semi-trusted) | The owner key | Show the transaction it is asked to sign faithfully, and sign only with the owner's approval. |
| **Soroban RPC** | Ledger inclusion | Accept and include signed transactions ([../src/lib/submitTx.ts](../src/lib/submitTx.ts)). |
| **Attacker** | Any of the above positions, a crafted link, a compromised npm dependency, or the serving host | — |
| **Other tabs on the owner's device** | This origin's `localStorage` | Nothing. Alert settings are data, not authority ([../src/lib/alerts.ts](../src/lib/alerts.ts)). |

Assets, most valuable first:

1. The owner's signature: no transaction is signed that the owner did not
   see described on screen and confirm.
2. Truthful safety display: the emergency stop, caps, and spend totals the
   owner bases decisions on.
3. Exact amounts: what is typed, shown, and submitted as a policy value is
   the same number at every step.
4. Confidentiality of the transaction history behind the dashboard's API key.
5. Availability of owner controls: when data can't be read, the UI must
   say so rather than degrade into something misleading.

## 3. Dataflow and trust boundaries

```mermaid
flowchart LR
    subgraph OwnerDevice["Owner device"]
        B[Browser: this dashboard]
        W[Freighter extension<br/>owner key]
        S[(localStorage:<br/>alert settings)]
    end
    subgraph Backend["Bridle Backend (semi-trusted)"]
        R[REST API: reads<br/>+ unsigned XDR builders]
    end
    subgraph Chain["Stellar network"]
        C[(Bridle contract)]
        P[Soroban RPC]
    end

    B -- "TB1: reads (JSON) + unsigned XDR" --> R
    B -- "TB2: unsigned XDR in, signed XDR out" --> W
    B -- "TB3: signed XDR submit only" --> P
    P -- "owner-signed policy tx" --> C
    R -- "chain reads" --> C
    B <--> S
```

- **TB1, dashboard to backend.** All reads cross this boundary
  ([../src/api/client.ts](../src/api/client.ts)). Anything crossing it is
  treated as untrusted input: it is validated where it feeds a decision
  (amounts, addresses, request IDs) and rendered as inert text elsewhere.
- **TB2, dashboard to Freighter.** The only place owner authority is spent.
  Guarded by the confirm step plus live account/network re-checks
  ([../src/lib/policyTx.ts](../src/lib/policyTx.ts)).
- **TB3, dashboard to Soroban RPC.** Write-only and one purpose:
  submitting a transaction Freighter just signed
  ([../src/lib/submitTx.ts](../src/lib/submitTx.ts)). The dashboard never
  reads the chain directly.
- **TB4, build-time configuration.** `VITE_*` values are inlined into the
  bundle; whoever serves the build chose them. Network identity
  ([../src/lib/network.ts](../src/lib/network.ts)) is one of these.

## 4. What this dashboard enforces vs. what it trusts

| Property | Status | Where |
|---|---|---|
| Nothing is signed without an explicit confirm step showing old → new | **Enforced in this repo** | `ConfirmDialog` ([../src/components/common/ConfirmDialog.tsx](../src/components/common/ConfirmDialog.tsx)); the kill switch keeps exactly one confirm ([../src/components/policy/KillSwitchToggle.tsx](../src/components/policy/KillSwitchToggle.tsx)) |
| Signing is blocked on any network but the configured one | **Enforced in this repo, twice per write** | Before build and again against Freighter's live network and the envelope's own passphrase: `assertSigningNetwork` ([../src/lib/network.ts](../src/lib/network.ts)) called from [../src/lib/policyTx.ts](../src/lib/policyTx.ts); the confirm dialog also disables Confirm on mismatch |
| A signature is only requested for the session's connected account | **Enforced in this repo** | Live re-read before signing, `AccountChangedError` / `WalletLockedError` ([../src/lib/policyTx.ts](../src/lib/policyTx.ts), [../src/lib/freighter.ts](../src/lib/freighter.ts)) |
| Amounts are never shown or submitted at a different scale than reality | **Enforced in this repo** | All unit conversion through decimal.js-backed [../src/lib/decimal.ts](../src/lib/decimal.ts); policy amounts parsed exactly at any magnitude ([../src/api/policy.ts](../src/api/policy.ts)); rendering only through `MoneyAmount` ([../src/components/common/MoneyAmount.tsx](../src/components/common/MoneyAmount.tsx)) |
| Unverified token scales never produce a guessed amount | **Enforced in this repo** | `decimalsFor` returns `null`, unknown tokens render raw units with a badge, and amount conversions throw ([../src/lib/tokens.ts](../src/lib/tokens.ts), [../src/lib/decimal.ts](../src/lib/decimal.ts)) |
| Safety state is never defaulted when unreadable | **Enforced in this repo** | 404 policy reads become "can't confirm", malformed snapshots throw, chain-unreachable 502s surface as errors ([../src/api/policy.ts](../src/api/policy.ts), [../src/lib/userMessage.ts](../src/lib/userMessage.ts)) |
| Backend-supplied strings cannot execute script | **Enforced in this repo** | React text rendering only (no `innerHTML`/`dangerouslySetInnerHTML` anywhere in `src/`), plus a build-time `'self'`-only CSP with no `unsafe-inline`/`unsafe-eval` ([../config/csp.ts](../config/csp.ts)) |
| Exported CSV cannot run formulas in a spreadsheet | **Enforced in this repo** | Formula-prefix neutralisation and RFC 4180 quoting ([../src/lib/csv.ts](../src/lib/csv.ts)) |
| A crafted URL cannot pre-sign or auto-submit a change | **Enforced in this repo** | Shortcut params are strictly validated and only *pre-fill* a form; signing still needs the confirm step ([../src/lib/blockedFix.ts](../src/lib/blockedFix.ts)) |
| Demo/test code paths cannot activate in a real build | **Enforced at build time** | Demo mode is a compile-time constant that drops the mock backend from real bundles ([../src/demo/demoMode.ts](../src/demo/demoMode.ts), `__BRIDLE_DEMO_MODE__` in [../vite.config.ts](../vite.config.ts)); the e2e wallet seam is inert unless a page-level script sets it ([../src/lib/freighter.ts](../src/lib/freighter.ts)) |
| What the backend reports (history, spend, policy values) is true | **Trusted, not verified** | This dashboard has no chain-reading path; a lying backend can show false values (F6). Residual risk accepted |
| The XDR the backend returns matches the change requested | **Trusted, partially checked** | The envelope's network passphrase is verified; the *contents* are finally verified by the owner reading Freighter's prompt (F1) |
| Only the owner's signature changes policy | **Enforced on-chain** (contract) | This dashboard adds no authority of its own |
| Token transfers obey the policy | **Not this repo** | Contract S1/S2 and the relayer's submission step |

## 5. Attack scenarios

Each row assumes the attacker has exactly what the second column says.

| # | Scenario | What the attacker can do | What limits it | Outcome |
|---|---|---|---|---|
| F1 | **Malicious backend swaps the transaction** (`POST /policy/*` returns XDR for a different change than the form requested) | Get the owner to sign a cap raise, allowlist entry, or ownership transfer they didn't intend | Nothing in this repo parses the XDR's policy contents; the defenses are the on-screen old → new confirm step, the envelope's network check ([../src/lib/policyTx.ts](../src/lib/policyTx.ts)), and **Freighter's own prompt**, which the owner is expected to read. Kill-switch confirms use the reserved danger tone so a swapped "resume spending" reads differently | **The owner's last line of defence is the wallet prompt.** A backend that lies in both places gets one unintended signature; the damage is whatever that single transaction does, and every policy change is one owner-signed transaction, so nothing accumulates silently |
| F2 | **Envelope or wallet on the wrong network** | Get a policy change signed for a different chain or contract instance than the owner thinks | `assertSigningNetwork` requires Freighter's live passphrase *and* the envelope's passphrase to equal `VITE_STELLAR_NETWORK_PASSPHRASE` ([../src/lib/network.ts](../src/lib/network.ts), called from [../src/lib/policyTx.ts](../src/lib/policyTx.ts)); the confirm dialog disables signing and explains the mismatch ([../src/components/common/ConfirmDialog.tsx](../src/components/common/ConfirmDialog.tsx)); `connect-src` in the CSP confines network calls to the configured backend and RPC origins ([../config/csp.ts](../config/csp.ts)) | **Blocked**, unless the serving host also misconfigures the passphrase (TB4) |
| F3 | **Account switched or wallet locked mid-session** | Trick a session into building transactions attributed to the wrong address | Live re-read immediately before signing throws `AccountChangedError`/`WalletLockedError` ([../src/lib/policyTx.ts](../src/lib/policyTx.ts), [../src/lib/freighter.ts](../src/lib/freighter.ts)); a watcher keeps the header chip and lock state current and posts a notice ([../src/context/WalletContext.tsx](../src/context/WalletContext.tsx)); errors render through `describeError` with "Nothing was changed." ([../src/lib/userMessage.ts](../src/lib/userMessage.ts)) | **Blocked.** Residual: a *non-owner* connected address still produces transactions the contract rejects at submission — a wasted signature, not a policy change |
| F4 | **Amount precision attack** (backend sends floats or integers above 2^53) | Make the dashboard show, or submit as policy, an amount different from what the owner entered or approved | Policy fields are re-quoted from raw JSON text and validated as exact integer strings before parsing ([../src/api/policy.ts](../src/api/policy.ts)); every scale conversion and comparison uses decimal.js ([../src/lib/decimal.ts](../src/lib/decimal.ts)); typed inputs are validated for sign, finiteness and token precision before any build call ([../src/lib/decimal.ts](../src/lib/decimal.ts), policy form tests in [../src/components/policy/](../src/components/policy)) | **Blocked for policy amounts at any size.** Residual: transaction amounts arrive as JSON numbers and are exact only up to 2^53 smallest units (see Limits) |
| F5 | **Token-scale spoofing** (a non-XLM SEP-41 token presented with wrong decimals) | Make 1 unit read as 1,000,000 | `VITE_TOKEN_DECIMALS` entries are integer-validated and dropped rather than coerced; XLM's scale is derived, not configured; unknown tokens get `null` decimals, render raw units with an unverified badge, and block amount edits by throwing ([../src/lib/tokens.ts](../src/lib/tokens.ts), [../src/lib/decimal.ts](../src/lib/decimal.ts)) | **Mitigated.** Residual: an operator listing a token's decimals without checking its contract is a configuration error this code cannot detect |
| F6 | **Backend lies about safety state** (kill switch off when it is on, inflated remaining budget) | Lull the owner into not acting | The dashboard refuses the opposite failure — it never invents a value when the backend can't answer: 404 → "can't confirm", malformed JSON → error, 502 `policy_unavailable` → error ([../src/api/policy.ts](../src/api/policy.ts), [../src/lib/userMessage.ts](../src/lib/userMessage.ts)). Cross-session kill-switch changes are surfaced as alerts ([../src/lib/alerts.ts](../src/lib/alerts.ts)); post-write reads use `?fresh=true` so the screen reflects the chain, not the backend's cache ([../src/hooks/usePolicy.ts](../src/hooks/usePolicy.ts)) | **Not prevented.** A compromised backend can display false reassurance; the on-chain record and contract reads remain the truth. Accepted residual risk, stated here deliberately |
| F7 | **XSS through backend strings** (destination, category label, rejection detail, agent address) | Run script in the owner's dashboard session | React renders all such values as text; `src/` contains no `innerHTML`, `dangerouslySetInnerHTML`, `eval` or `document.write`; the production CSP is `'self'`-only for script/style with no `unsafe-inline`/`unsafe-eval`, enforced against the demo build by [../e2e/demo-csp.spec.ts](../e2e/demo-csp.spec.ts) | **Mitigated.** Residual: a compromised serving host or build pipeline defeats both layers (F13) |
| F8 | **CSV formula injection** (a hostile `detail` such as `=cmd|...`) | Execute when the owner opens an export in a spreadsheet | Cells that could parse as formulas get a leading apostrophe; quoting follows RFC 4180; the file is built entirely in the browser ([../src/lib/csv.ts](../src/lib/csv.ts), [../src/lib/download.ts](../src/lib/download.ts)) | **Mitigated.** Amount columns carry both the exact decimal string and the raw on-chain integer |
| F9 | **Crafted link pre-loads a policy change** (`/policy?fix=...&amount=...`) | Push the owner toward signing a change they didn't originate | Shortcut URLs are re-parsed strictly: amounts must be whole positive integers, destinations must pass full StrKey checksum validation, anything malformed is ignored; the shortcut only opens a form, and signing still passes through the confirm dialog ([../src/lib/blockedFix.ts](../src/lib/blockedFix.ts), [../src/lib/stellarAddress.ts](../src/lib/stellarAddress.ts)) | **Blocked.** A shortcut never signs |
| F10 | **API key disclosure** (`VITE_BRIDLE_API_KEY` is in the JS bundle) | Read the owner's transaction history with the dashboard's key | Nothing technical can hide it. The documented mitigation is operational: a key issued to this dashboard alone, revocable without affecting agents, kept off public URLs ([../src/api/client.ts](../src/api/client.ts), README "Pointing at Bridle Backend") | **Accepted residual risk with bounds.** The key reads history; it cannot sign, change policy, or move funds |
| F11 | **Clickjacking** on a self-hosted deployment | Overlay the dashboard and steal a confirm click | `object-src 'none'`, `base-uri 'self'`, `form-action 'none'` and script restrictions ship in the `<meta>` CSP ([../config/csp.ts](../config/csp.ts)); keyboard users cannot confirm by accident — focus starts on Cancel, Tab is trapped, Escape cancels ([../src/components/common/ConfirmDialog.tsx](../src/components/common/ConfirmDialog.tsx), [../e2e/demo-keyboard.spec.ts](../e2e/demo-keyboard.spec.ts)) | **Partially mitigated.** `<meta>` CSP cannot carry `frame-ancestors`; a non-Pages host must send that header itself (README, "Security headers") |
| F12 | **Tampered `localStorage`** (another tab sets a threshold or dismissal key) | Suppress or force a spend alert | Settings are read back through range-checked parsers and storage failures fall back to defaults ([../src/lib/alerts.ts](../src/lib/alerts.ts)); alert settings influence no signature, no policy value, and no amount | **Contained.** Worst case is a wrong or missing in-app alert |
| F13 | **Supply-chain / serving-host compromise** (a malicious npm dependency, or whoever serves `dist/`) | Replace the entire dashboard: exfiltrate the API key, show false state, ask Freighter to sign anything | CI runs `npm audit --audit-level=high` on every push and PR and Dependabot opens weekly grouped updates ([../.github/workflows/ci.yml](../.github/workflows/ci.yml), [../.github/dependabot.yml](../.github/dependabot.yml)); the CSP confines runtime network access to the configured origins; the coverage floor and e2e suite pin the behaviours this document relies on ([../vite.config.ts](../vite.config.ts), [../e2e/](../e2e)) | **Not prevented.** Anyone serving the build can change what the owner sees; owners should load the dashboard only from the host their operator publishes |
| F14 | **Test/demo paths in production** (activating the mock backend or the e2e wallet seam) | Make a "real" deployment show mock data, or fake a wallet connection | Demo mode is a compile-time constant: real builds tree-shake the mock backend out of the bundle ([../src/demo/demoMode.ts](../src/demo/demoMode.ts), __BRIDLE_DEMO_MODE__ defined in [../vite.config.ts](../vite.config.ts)); demo builds always render the banner and never touch the network (verified by [../e2e/demo.spec.ts](../e2e/demo.spec.ts) and [../src/demo/mockBackend.test.ts](../src/demo/mockBackend.test.ts)); the wallet seam short-circuits only when a page-level script sets `window.__BRIDLE_TEST_WALLET__` — injecting that script already requires defeating the CSP ([../src/lib/freighter.ts](../src/lib/freighter.ts)) | **Mitigated.** The seam never *signs* anything; it only answers read calls during tests |

## 6. STRIDE summary

| Category | Main threat | Control | Residual risk |
|---|---|---|---|
| **S**poofing | Something acting as the owner, or as Freighter's current account | Live account re-read before every signature ([../src/lib/policyTx.ts](../src/lib/policyTx.ts)) | Stolen owner key (contract S3); malicious Freighter or host build (F13) |
| **T**ampering | Altering a typed amount between screen, request, and chain | decimal.js-only conversion with exact integer-string parsing ([../src/lib/decimal.ts](../src/lib/decimal.ts), [../src/api/policy.ts](../src/api/policy.ts)) | Backend-built XDR contents (F1); transaction amounts above 2^53 units |
| **R**epudiation | Owner denying a change they signed | Every change is an on-chain owner-signed transaction with a hash surfaced on failure ([../src/lib/submitTx.ts](../src/lib/submitTx.ts)) | None added by this repo |
| **I**nformation disclosure | Reading the transaction history; leaking spend patterns | Key policy in F10; CSP-confined network access ([../config/csp.ts](../config/csp.ts)); exports and alerts stay in the browser ([../src/lib/download.ts](../src/lib/download.ts), [../src/lib/alerts.ts](../src/lib/alerts.ts)) | The bundled API key is readable by anyone who can load the dashboard; on-chain spend is public by design |
| **D**enial of service | Backend or RPC outage blocking owner controls, or misleading fallback | Never-defaulted safety state and distinct "can't confirm" rendering ([../src/api/policy.ts](../src/api/policy.ts), [../src/components/policy/PolicyUnavailableNotice.tsx](../src/components/policy/PolicyUnavailableNotice.tsx)); retry only for transient failures ([../src/lib/userMessage.ts](../src/lib/userMessage.ts)) | A down backend means a blind owner; the kill switch itself also depends on the contract's TTL (contract S5) |
| **E**levation of privilege | A non-owner address or demo/test path issuing policy changes | Owner-only enforcement lives in the contract; this repo signs only after confirm + live network/account checks, and demo/test paths never sign ([../src/lib/policyTx.ts](../src/lib/policyTx.ts), [../src/demo/demoMode.ts](../src/demo/demoMode.ts)) | None available to this code path |

## 7. Limits (residual risks, stated)

- **Backend data is trusted for display.** There is no chain-reading path;
  caps, spend, history and kill-switch state are only as honest as the
  backend (F6). The mitigation is the opposite failure mode: this repo
  refuses to guess when data is missing or malformed.
- **Transaction amounts are JSON numbers**, exact only up to 2^53 smallest
  units (about 900 million XLM). Policy amounts are exact at any size
  ([../src/api/policy.ts](../src/api/policy.ts)). Tracked in README,
  "Known gaps".
- **The XDR returned by the backend is not content-checked.** The network
  passphrase is; the arguments are not. The owner reading Freighter's
  prompt is the final control (F1).
- **The bundled API key is public** to anyone who can load the dashboard
  (F10). It grants reads only.
- **`<meta>` CSP cannot set `frame-ancestors`** on GitHub Pages-style
  hosting; self-hosters must send the header (F11).
- **Disconnect is local.** It clears this app's session only; revoking the
  site's Freighter access happens in the extension
  ([../src/context/WalletContext.tsx](../src/context/WalletContext.tsx)).
- **Alerts are advisory and local.** They show only while the dashboard is
  open, per browser, and influence no signing decision
  ([../src/lib/alerts.ts](../src/lib/alerts.ts)).
- **Aggregates can undercount.** "Spent today, by agent" sums one 200-row
  page ([../src/lib/agentSpend.ts](../src/lib/agentSpend.ts)) and CSV
  export stops at 5,000 rows ([../src/lib/csv.ts](../src/lib/csv.ts));
  both say so in the UI rather than hiding the truncation.
- **No preview of a change's effect.** `POST /policy/preview` doesn't
  exist in Backend 0.2.0 (README, "Known gaps").
- **x402 settlements are outside Bridle's enforcement**, as in the
  contract's model; this dashboard only labels them
  ([../src/lib/x402.ts](../src/lib/x402.ts)).

## 8. What this dashboard does **not** protect against

- A stolen owner key (contract S3): full policy control, detectable only
  through on-chain events.
- A malicious or compromised Freighter extension, browser, or serving host:
  any of them can present a different reality than this code renders (F13).
- A malicious backend's *displayed* values (F6), though it cannot make this
  dashboard sign or guess.
- Payments that never consult the contract: direct agent-key transfers and
  facilitator-settled x402 payments (contract section 7).
- Prices and value: caps are token units, not dollars.
- Availability of the kill switch when the contract instance itself is
  archived (contract S5) or the network is down.

## 9. Assumptions

- Freighter displays the transaction it is asked to sign faithfully, and
  its error/result shapes behave as documented in
  [../src/lib/freighter.ts](../src/lib/freighter.ts).
- The deployed dashboard is served over HTTPS from the host the operator
  publishes, and its `VITE_*` values match the backend it points at
  (passphrase and RPC URL in particular; README, "Network safety").
- decimal.js arithmetic is correct for the magnitudes this app passes it.
- Bridle Backend's schemas match [../src/api/types.ts](../src/api/types.ts);
  mismatches should fail loudly (malformed-policy errors), not silently.

## 10. Review triggers

Update this document whenever the signing path changes
(`src/lib/policyTx.ts`, `src/lib/freighter.ts`, `src/lib/network.ts`,
`src/lib/submitTx.ts`), amount handling changes
(`src/lib/decimal.ts`, `src/lib/tokens.ts`, `src/api/policy.ts`), the
CSP or build modes change (`config/csp.ts`, `vite.config.ts`,
`src/demo/demoMode.ts`), or Bridle Backend ships a version that moves any
endpoint this dashboard consumes.
