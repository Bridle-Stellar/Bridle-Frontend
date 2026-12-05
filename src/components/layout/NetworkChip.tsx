import { EXPECTED_NETWORK_NAME, isExpectedNetwork, networkName } from '../../lib/network'

/**
 * Always-visible statement of which network this dashboard signs for.
 * MAINNET is styled as a caution (real funds). When the connected wallet
 * is on a different network, the chip turns red and names both, and every
 * signing step is blocked (see ConfirmDialog and src/lib/policyTx.ts).
 */
export function NetworkChip({ walletPassphrase }: { walletPassphrase?: string | null }) {
  const mismatch = walletPassphrase != null && !isExpectedNetwork(walletPassphrase)

  if (mismatch) {
    return (
      <span role="status" className="rounded-full border border-blocked bg-blocked-soft px-2.5 py-1 text-xs font-semibold text-blocked">
        Wrong network: Freighter is on {networkName(walletPassphrase)}, expected {EXPECTED_NETWORK_NAME}
      </span>
    )
  }

  const mainnet = EXPECTED_NETWORK_NAME === 'MAINNET'
  return (
    <span
      className={`rounded-full border px-2.5 py-1 text-xs font-semibold tracking-wide ${
        mainnet ? 'border-warning bg-warning-soft text-warning' : 'border-border bg-paper-muted text-ink'
      }`}
      title={mainnet ? 'Policy changes here affect real funds.' : 'Policy changes here use test funds only.'}
    >
      <span className="sr-only">Network: </span>
      {EXPECTED_NETWORK_NAME}
    </span>
  )
}
