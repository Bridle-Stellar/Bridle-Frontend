
## Pre-Signing XDR Verification

Before `signAndSubmitPolicyTx` (`src/lib/policyTx.ts`) passes an unsigned XDR envelope to Freighter, `verifyTransactionXdr` (`src/lib/verifyTxXdr.ts`) validates the base64 XDR structure and checks that the expected contract/function intent matches, aborting with `TamperedTransactionError` on any mismatch.
