/**
 * The Bridle Contract this dashboard is configured to sign for.
 *
 * Bridle Backend builds the unsigned transaction, so the contract it targets
 * is only trustworthy if this side can check it against something the
 * backend does not control. That something is configuration:
 * VITE_BRIDLE_CONTRACT_ID, which must be the same contract ID the backend
 * uses. See src/lib/verifyTxXdr.ts for the check and docs/THREAT_MODEL.md
 * for the threat it closes.
 */

/** Configured Bridle contract ID, or '' when the operator has not set one. Never defaulted or guessed. */
export function expectedPolicyContractId(): string {
  const configured = import.meta.env.VITE_BRIDLE_CONTRACT_ID
  return typeof configured === 'string' ? configured.trim() : ''
}
