import { Networks } from '@stellar/stellar-sdk'
import { describe, expect, it } from 'vitest'
import { assertSigningNetwork, EXPECTED_NETWORK_NAME, explorerTxUrl, isExpectedNetwork, NetworkMismatchError, networkMismatchMessage, networkName } from './network'

describe('networkName', () => {
  it('names the well-known networks from their passphrases', () => {
    expect(networkName(Networks.PUBLIC)).toBe('MAINNET')
    expect(networkName(Networks.TESTNET)).toBe('TESTNET')
    expect(networkName(Networks.FUTURENET)).toBe('FUTURENET')
  })

  it('never guesses for anything else', () => {
    expect(networkName('My private net ; 2026')).toBe('CUSTOM NETWORK')
    expect(networkName(null)).toBe('CUSTOM NETWORK')
  })
})

describe('configured network (defaults to testnet)', () => {
  it('is testnet in tests and .env.example', () => {
    expect(EXPECTED_NETWORK_NAME).toBe('TESTNET')
    expect(isExpectedNetwork(Networks.TESTNET)).toBe(true)
    expect(isExpectedNetwork(Networks.PUBLIC)).toBe(false)
    expect(isExpectedNetwork(null)).toBe(false)
  })
})

describe('networkMismatchMessage', () => {
  it('names both networks, says nothing was signed, and gives the next step', () => {
    expect(networkMismatchMessage(Networks.PUBLIC)).toBe(
      'Freighter is set to MAINNET, but this dashboard is set up for TESTNET. Nothing was signed. Switch Freighter to TESTNET, then try again.',
    )
  })
})

describe('assertSigningNetwork', () => {
  it('passes when wallet and envelope are both on the configured network', () => {
    expect(() => assertSigningNetwork({ walletPassphrase: Networks.TESTNET, envelopePassphrase: Networks.TESTNET })).not.toThrow()
  })

  it('blocks when the wallet is on another network', () => {
    expect(() => assertSigningNetwork({ walletPassphrase: Networks.PUBLIC, envelopePassphrase: Networks.TESTNET })).toThrow(NetworkMismatchError)
  })

  it('blocks when the backend built the transaction for another network', () => {
    expect(() => assertSigningNetwork({ walletPassphrase: Networks.TESTNET, envelopePassphrase: Networks.PUBLIC })).toThrow(NetworkMismatchError)
  })
})

describe('explorerTxUrl', () => {
  it('builds Stellar Expert URLs for testnet and mainnet', () => {
    expect(explorerTxUrl('abc123', 'TESTNET')).toBe('https://stellar.expert/explorer/testnet/tx/abc123')
    expect(explorerTxUrl('abc123', 'MAINNET')).toBe('https://stellar.expert/explorer/public/tx/abc123')
  })

  it('defaults to the configured network', () => {
    expect(explorerTxUrl('abc123')).toBe('https://stellar.expert/explorer/testnet/tx/abc123')
  })

  it('returns null for unsupported networks', () => {
    expect(explorerTxUrl('abc123', 'FUTURENET')).toBeNull()
    expect(explorerTxUrl('abc123', 'CUSTOM NETWORK')).toBeNull()
  })
})
