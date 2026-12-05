import { Networks } from '@stellar/stellar-sdk'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { NetworkChip } from './NetworkChip'

describe('NetworkChip', () => {
  it('always states the configured network', () => {
    render(<NetworkChip />)
    expect(screen.getByText('TESTNET')).toBeInTheDocument()
  })

  it('stays calm when the wallet matches', () => {
    render(<NetworkChip walletPassphrase={Networks.TESTNET} />)
    expect(screen.queryByText(/Wrong network/)).not.toBeInTheDocument()
  })

  it('names both networks when the wallet is on another one', () => {
    render(<NetworkChip walletPassphrase={Networks.PUBLIC} />)
    expect(screen.getByRole('status')).toHaveTextContent('Wrong network: Freighter is on MAINNET, expected TESTNET')
  })
})
