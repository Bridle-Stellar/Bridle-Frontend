import { Networks } from '@stellar/stellar-sdk'
import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { connectedWallet, renderWithProviders } from '../../test/renderWithProviders'
import { ConfirmDialog } from './ConfirmDialog'

function renderDialog(networkPassphrase: string) {
  const onConfirm = vi.fn()
  renderWithProviders(<ConfirmDialog open title="Update daily cap?" confirmLabel="Sign & save" onConfirm={onConfirm} onCancel={vi.fn()} />, {
    wallet: connectedWallet({ networkPassphrase }),
  })
  return onConfirm
}

describe('ConfirmDialog network safety', () => {
  it('names the network every policy change signs on', () => {
    renderDialog(Networks.TESTNET)
    expect(screen.getByText('Signs on network')).toBeInTheDocument()
    expect(screen.getByText('TESTNET')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign & save' })).toBeEnabled()
  })

  it('blocks signing and explains when Freighter is on another network', () => {
    renderDialog(Networks.PUBLIC)
    expect(screen.getByRole('alert')).toHaveTextContent('Freighter is set to MAINNET, but this dashboard is set up for TESTNET.')
    expect(screen.getByRole('button', { name: 'Sign & save' })).toBeDisabled()
  })
})
