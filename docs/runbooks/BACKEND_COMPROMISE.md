# Runbook: malicious or compromised Bridle Backend

Use this runbook when Bridle Backend may be compromised, or when the
dashboard, policy values or transaction history look wrong. The dashboard
trusts Bridle Backend for reads and for building policy transactions. The
owner's wallet signature is still required, but that signature alone does
not prove the backend is honest.

This runbook was reviewed against the code on `main` on 2026-12-22:
`src/api/client.ts`, `src/api/policy.ts`, `src/lib/policyTx.ts`,
`src/lib/network.ts`, `src/lib/submitTx.ts`, `src/lib/freighter.ts`,
`src/lib/decimal.ts`, `src/lib/userMessage.ts`, `src/lib/csv.ts` and
`src/components/common/ConfirmDialog.tsx`.

## What the dashboard verifies

- **Exact amounts.** Every amount from Bridle Backend is an integer in
  the token's smallest unit. `src/lib/decimal.ts` converts it with
  `decimal.js`, and `MoneyAmount` always shows the token symbol. Policy
  amounts in `GET /policy` are parsed from the raw JSON text into exact
  decimal strings (`parsePolicyJson`), so values above 2^53 are not
  rounded. Transaction history amounts arrive as JSON numbers and are
  exact up to 2^53 smallest units.
- **Unreadable policy is never guessed.** If `GET /policy` returns a
  malformed body, or answers 502 `policy_unavailable`, the dashboard
  shows an error. A 404 (`available: false`) shows "Can't confirm current
  policy details". The emergency stop and limits are never defaulted.
- **Network checks before signing.** `signAndSubmitPolicyTx`
  (`src/lib/policyTx.ts`) checks the configured network first, then reads
  Freighter's live network and account, then checks the network
  passphrase of the transaction envelope returned by Bridle Backend. Any
  mismatch blocks signing with a plain explanation. The confirm dialog
  also names the network and blocks confirmation on a mismatch.
- **Wallet state before signing.** If Freighter is locked, or its live
  account is not the account connected to this session, the dashboard
  refuses to sign.
- **Owner signature only.** The dashboard never signs on the owner's
  behalf or holds the owner's secret key. Freighter asks the owner to
  approve the transaction, and the owner can decline.
- **Submission status.** The signed envelope goes only to the configured
  `VITE_SOROBAN_RPC_URL`. The dashboard waits for Soroban RPC to report
  `SUCCESS`, and the policy screens refresh with `GET /policy?fresh=true`
  after a successful write.
- **No raw errors.** Every UI error goes through `describeError`
  (`src/lib/userMessage.ts`). Backend details are not shown raw.

## What the dashboard does not verify

- **It does not read the chain for display data.** Transaction history,
  spend totals, stats, policy state, allowlists, agents and the emergency
  stop all come from Bridle Backend. A compromised backend can lie about
  any of them, hide payments, or invent approvals. The dashboard has no
  independent chain read to cross-check these values.
- **It does not decode or compare the transaction it signs.** The old ->
  new values and the confirm dialog come from the dashboard's own state
  and the owner's input. The XDR returned by `POST /policy/*` is checked
  only for its network passphrase. The dashboard does not verify the
  contract address, function name, arguments or amount inside that XDR
  against what the dialog shows. A compromised backend can return a
  transaction for a different contract, function or amount. The network
  check does not catch that. Review what Freighter displays before
  approving, and treat any unexpected prompt as a warning.
- **It does not verify the contract owner, agents or allowlist on chain.**
  It shows what `GET /policy` reports.
- **It does not guarantee that a `SUCCESS` RPC response matches the final
  ledger effects.** Trust in the configured Soroban RPC endpoint is
  assumed.
- **The dashboard API key is not secret.** `VITE_BRIDLE_API_KEY` is
  built into the JavaScript bundle; anyone who can load the dashboard can
  read it. Revoke and rotate a leaked key.
- **x402 and rejection text are backend-provided.** x402 payments are
  recognised from their `detail` text. Rejection reasons and details come
  from Bridle Backend.
- **Unverified token decimals are not guessed.** An unknown token is shown
  in raw units with a warning, and limit editing is blocked for it.

## Immediate steps

1. **Stop signing.** Do not approve any Freighter prompt that comes from
   the dashboard while the backend is suspect. Close the Freighter popup
   to decline. Disconnect the site from Bridle's Settings screen, and
   remove it from Freighter's connected-sites list if you want to revoke
   access fully.
2. **Keep a trusted path to the contract.** Identify the contract ID and
   network from the operator or `VITE_BRIDLE_API_URL` /
   `VITE_STELLAR_NETWORK_PASSPHRASE` configuration. Do not use the
   suspected backend to read or change policy.
3. **Report it.** Follow [SECURITY.md](../../SECURITY.md) for the frontend.
   Report backend or relayer problems to
   [Bridle-Backend](https://github.com/Bridle-Stellar/Bridle-Backend), and
   contract problems to
   [Bridle-Contract](https://github.com/Bridle-Stellar/Bridle-Contract).
   Do not open a public issue for an active compromise.

## Check on chain with an explorer

Use the explorer for the network the contract is on. Replace
`<CONTRACT_ID>`, `<HASH>` and `<ADDRESS>` with the real values.

| What | Testnet | Mainnet |
| --- | --- | --- |
| Contract | https://stellar.expert/explorer/testnet/contract/&lt;CONTRACT_ID&gt; | https://stellar.expert/explorer/public/contract/&lt;CONTRACT_ID&gt; |
| Transaction | https://stellar.expert/explorer/testnet/tx/&lt;HASH&gt; | https://stellar.expert/explorer/public/tx/&lt;HASH&gt; |
| Account | https://stellar.expert/explorer/testnet/account/&lt;ADDRESS&gt; | https://stellar.expert/explorer/public/account/&lt;ADDRESS&gt; |

A wrong network in the explorer or in the dashboard's network chip is a
red flag. Check all of the following:

1. **Contract policy state.** Open the contract page and read the
   contract's stored policy, or invoke its read-only `get_policy()` and
   `get_spend_status()` views with a trusted tool. Compare the owner,
   agents, token, daily cap, per-call max, spent today, allowlist and
   `kill_switch_active` with what the dashboard showed. If the emergency
   stop is off but the dashboard showed it on, or an owner, agent,
   allowlist entry or limit is unrecognised, treat the contract state as
   changed without your consent.
2. **Policy-change transactions.** Export CSV from the Transactions
   screen if it still loads. The file includes `contract_tx_hash` and
   `payment_tx_hash` for each row. Open each hash on the explorer and
   confirm the transaction exists on the expected network and its
   contract invocation matches a change you made. A hash that does not
   resolve, points to another network, or resolves to a different
   function or amount is evidence the backend data is false. Because the
   CSV is built from backend data, the explorer is the source of truth.
3. **Contract invocation history.** On the contract page, review recent
   transactions and invocations. Look for calls you did not make:
   ownership transfer or acceptance, agent additions or removals,
   allowlist additions or removals, daily cap or per-call max changes,
   or kill-switch toggles.
4. **Payments and balances.** Check the token transfers and account
   balances for the owner, agent and destination addresses on the
   explorer. Compare the real outgoing payments with the approved
   payments and totals the dashboard showed. Missing or altered history
   in the dashboard does not mean the payments did not happen on chain.
5. **Amounts.** Compare amounts as exact smallest-unit integers or exact
   decimal strings. Do not compare with floating-point math. On the
   Policy screen the dashboard's values are exact decimal strings; use
   those or the explorer's raw values.

## If the backend is confirmed compromised

- **If you did not sign anything:** your policy is unchanged unless the
  contract shows an unauthorised change. Revoke the dashboard's API key,
  rotate backend secrets with the operator, and do not use the backend
  until it is rebuilt or replaced. Re-check the contract state on the
  explorer before trusting the dashboard again.
- **If you signed a transaction built by the compromised backend:** the
  backend could have put a different call in that XDR. On the explorer,
  find that contract invocation and check its effect. Using a trusted
  path (another backend you control, or a transaction built and signed
  directly with the contract), turn the emergency stop on, remove unknown
  agents and allowlist entries, restore limits, and transfer ownership if
  an ownership change is pending or unexpected. Only the owner wallet can
  make these calls; the frontend cannot undo them for you.
- **If the owner wallet itself may be compromised:** this runbook does
  not cover that. Move ownership to a new owner wallet from a trusted
  device, and follow the wallet's own security guidance.
- **After recovery:** confirm every policy value again on the explorer.
  Check the dashboard's network chip and `GET /policy` values against
  the explorer before making new changes. Keep the old API key revoked.

## If the dashboard only looks wrong

A single wrong number can also come from a stale cache or an older
backend. `GET /policy` is cached by Bridle Backend unless `fresh=true`,
and the dashboard re-reads with `?fresh=true` after each change. Against
an older backend, `GET /policy` 404s and the dashboard says it cannot
confirm policy. Compare with the explorer first, then report the
difference with the request ID shown in the error message and the time
(UTC) you saw it.
