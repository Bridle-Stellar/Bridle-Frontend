# Frequently Asked Questions

Answers for owners using the Bridle Frontend dashboard. Everything here
is based on this repo's code and README; where a question is about the
contract or the backend, the answer says so and points at the right repo.

## 1. Who can change my policy?

Only the policy's **owner** address can change it. Policy changes are
built by Bridle Backend as unsigned transactions, signed in your
Freighter wallet, and submitted directly to the Stellar network. The
contract itself rejects owner-only calls from any other address at
submission time, so the Policy and Settings screens will build valid
transactions for any connected address, but only the owner's signature
will be accepted. See
[README › Wallet requirements](README.md#wallet-requirements) and
`src/lib/policyTx.ts`.

## 2. Does the dashboard hold my funds?

No. The dashboard never holds, moves, or has access to your funds. It
reads spend data from Bridle Backend and asks Freighter to sign policy
changes; your keys never leave Freighter. What the dashboard *does* do
with money is show amounts and build policy-change transactions — it
never transfers tokens. x402 payments are settled by the API's own
facilitator, not by this dashboard (see `src/lib/x402.ts`).

## 3. Where is my data stored?

The dashboard itself does not store your data. Transaction history,
spend summaries and stats are read from Bridle Backend; policy state is
read from the Bridle Contract via Bridle Backend's `GET /policy`. The
only things this frontend stores locally are your session preferences
(alert thresholds and the last-seen emergency-stop state) in
`localStorage`. See `src/lib/alerts.ts` and the README.

## 4. What is the emergency stop?

It is a kill switch held in the Bridle Contract. When it is on, all agent
spending is halted. The Overview and Policy screens show its current
state, and every screen shows an in-app alert when it is turned on or
off — including changes made elsewhere since the dashboard was last open.
If the backend cannot confirm the state, the dashboard says so rather
than guessing. See
[CONTRIBUTING › Safety-critical state](../CONTRIBUTING.md#safety-critical-state).

## 5. Why was my agent's payment blocked?

Bridle Backend records a `rejection_reason` on each rejected payment.
The dashboard translates every known code into a plain-language sentence:
destination not allowlisted, per-call max exceeded, daily cap exceeded,
kill switch active, chain authorization denied, or an upstream error.
A rejected payment also has a shortcut (for example "Raise per-call max →")
that opens the Policy screen with the change filled in — but it never
signs; it still shows old → new and waits for you. See
`src/lib/rejectionReasons.ts`.

## 6. What is an x402 payment?

An x402 payment is an agent payment to an HTTP API that asked for payment
with HTTP 402. Bridle checked and recorded the spend on-chain, but the
API's own facilitator moves the funds, so the transaction has no payment
hash — that's expected, not a missing hash. The dashboard labels these
"authorized, settled by the API" and shows the merchant address (the
destination). The API's URL is logged by the backend, not stored, so the
dashboard cannot show it. See `src/lib/x402.ts`.

## 7. Can I export my transactions?

Yes. **Export CSV** on the Transactions screen downloads every transaction
matching the current filters, up to 5,000 rows, and says so if there are
more. The file includes UTC timestamps, status, the amount as an exact
decimal plus the raw on-chain integer, and the rejection reason. It is
built in the browser. See `src/components/transactions/ExportCsvButton.tsx`
and `src/lib/csv.ts`.

## 8. Which networks are supported?

The dashboard signs for exactly one network: the one named by
`VITE_STELLAR_NETWORK_PASSPHRASE` (testnet by default). The header always
shows it as a **TESTNET** / **MAINNET** chip. If Freighter is on any other
network, the chip turns red, names both networks, and signing is blocked
with a plain explanation. The check runs again right before Freighter
signs, against Freighter's live network. See
[README › Network safety](README.md#network-safety).

## 9. What wallets does the dashboard support?

The [Freighter](https://www.freighter.app/) browser extension, installed
and unlocked. Its selected network must match the dashboard's configured
network. The connected account must be the policy's owner to make policy
changes. See
[README › Wallet requirements](README.md#wallet-requirements).

## 10. Does the dashboard show my agent's spend by agent?

Today's approved spend can be split by agent on the Overview screen, but
Bridle Backend has no per-agent totals, so the dashboard adds up one page
of today's approved payments (its 200-row maximum). When there are more,
the card says its totals may be low. The Transactions screen can't filter
by agent. See [README › Known gaps](README.md#known-gaps).

## 11. I saw "Can't confirm current policy details" — what happened?

The dashboard reads the current policy from Bridle Backend's `GET /policy`.
If the backend is a 0.1 build (which has no `GET /policy`, answering 404)
or a 0.2 build that can't read the chain (answering 502), the dashboard
says it can't confirm the policy rather than guessing. This is a safety
choice: never default the emergency stop or any limit. See
[README › Known gaps](README.md#known-gaps) and
`src/api/policy.ts`.

## 12. How do I remove an agent or a destination?

From the Policy screen. Removing a destination removes its allowlist
entry; removing an agent unregisters it from the contract. The contract
itself refuses removing the last remaining registered agent. Every
change shows old → new and waits for your signature in Freighter.