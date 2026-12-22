/**
 * Which Stellar network this dashboard signs for, and the check that runs
 * before every signature.
 *
 * The target network is explicit configuration (VITE_STELLAR_NETWORK_PASSPHRASE,
 * which must match Bridle Backend's NETWORK_PASSPHRASE). If Freighter is on
 * any other network, signing is blocked: a policy change signed for the
 * wrong chain either fails confusingly or, worse, changes a different
 * contract than the owner thinks.
 */
import { Networks } from '@stellar/stellar-sdk'

export const EXPECTED_NETWORK_PASSPHRASE: string = import.meta.env.VITE_STELLAR_NETWORK_PASSPHRASE || Networks.TESTNET

export type NetworkName = 'MAINNET' | 'TESTNET' | 'FUTURENET' | 'CUSTOM NETWORK'

/** Short, human name for a network passphrase. Never guesses: anything unrecognised is "CUSTOM NETWORK". */
export function networkName(passphrase: string | null | undefined): NetworkName {
  switch (passphrase) {
    case Networks.PUBLIC:
      return 'MAINNET'
    case Networks.TESTNET:
      return 'TESTNET'
    case Networks.FUTURENET:
      return 'FUTURENET'
    default:
      return 'CUSTOM NETWORK'
  }
}

export const EXPECTED_NETWORK_NAME: NetworkName = networkName(EXPECTED_NETWORK_PASSPHRASE)

export function isExpectedNetwork(passphrase: string | null | undefined): boolean {
  return passphrase === EXPECTED_NETWORK_PASSPHRASE
}

/** Plain-language explanation of a wallet/app network mismatch, with the next step. */
export function networkMismatchMessage(walletPassphrase: string | null | undefined): string {
  const wallet = networkName(walletPassphrase)
  const walletLabel = wallet === EXPECTED_NETWORK_NAME ? 'a different network' : wallet
  return `Freighter is set to ${walletLabel}, but this dashboard is set up for ${EXPECTED_NETWORK_NAME}. Nothing was signed. Switch Freighter to ${EXPECTED_NETWORK_NAME}, then try again.`
}

export class NetworkMismatchError extends Error {
  constructor(walletPassphrase: string | null | undefined) {
    super(networkMismatchMessage(walletPassphrase))
    this.name = 'NetworkMismatchError'
  }
}

/**
 * Throws NetworkMismatchError unless the wallet AND the transaction
 * envelope Bridle Backend built are both for the configured network.
 */
export function assertSigningNetwork({ walletPassphrase, envelopePassphrase }: { walletPassphrase: string | null | undefined; envelopePassphrase: string }) {
  if (!isExpectedNetwork(walletPassphrase)) throw new NetworkMismatchError(walletPassphrase)
  if (!isExpectedNetwork(envelopePassphrase)) {
    throw new NetworkMismatchError(envelopePassphrase)
  }
}

/**
 * Stellar Expert transaction URL for the configured network (mainnet or testnet),
 * or null for unsupported/custom networks.
 */
export function explorerTxUrl(txHash: string, network: NetworkName = EXPECTED_NETWORK_NAME): string | null {
  switch (network) {
    case 'MAINNET':
      return `https://stellar.expert/explorer/public/tx/${encodeURIComponent(txHash)}`
    case 'TESTNET':
      return `https://stellar.expert/explorer/testnet/tx/${encodeURIComponent(txHash)}`
    default:
      return null
  }
}
