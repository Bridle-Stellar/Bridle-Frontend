import { beforeEach, describe, expect, it, vi } from 'vitest'
import { connectWallet, FreighterNotInstalledError, getConnectedWallet, readLiveWallet, signXdr, WalletDeclinedError } from './freighter'

// Shapes below follow freighter-api 6.0.1's types; the declined error is
// Freighter's FreighterApiDeclinedError ({ code: -4, ... }).
const api = vi.hoisted(() => ({
  isConnected: vi.fn(),
  isAllowed: vi.fn(),
  requestAccess: vi.fn(),
  getAddress: vi.fn(),
  getNetwork: vi.fn(),
  signTransaction: vi.fn(),
  WatchWalletChanges: vi.fn(),
}))
vi.mock('@stellar/freighter-api', () => api)

const DECLINED = { code: -4, message: 'The user rejected this request.' }
const OWNER = 'GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ'
const TESTNET = { network: 'TESTNET', networkPassphrase: 'Test SDF Network ; September 2015' }

describe('freighter wrapper', () => {
  beforeEach(() => {
    api.isConnected.mockResolvedValue({ isConnected: true })
    api.isAllowed.mockResolvedValue({ isAllowed: true })
    api.getAddress.mockResolvedValue({ address: OWNER })
    api.getNetwork.mockResolvedValue(TESTNET)
    api.requestAccess.mockResolvedValue({ address: OWNER })
  })

  it('reports "not installed" when isConnected is false', async () => {
    api.isConnected.mockResolvedValue({ isConnected: false })
    await expect(connectWallet()).rejects.toBeInstanceOf(FreighterNotInstalledError)
    await expect(getConnectedWallet()).resolves.toBeNull()
  })

  it('connects with the address and network Freighter returns', async () => {
    await expect(connectWallet()).resolves.toEqual({ address: OWNER, ...TESTNET })
  })

  it('turns a declined connect prompt into WalletDeclinedError', async () => {
    api.requestAccess.mockResolvedValue({ address: '', error: DECLINED })
    await expect(connectWallet()).rejects.toBeInstanceOf(WalletDeclinedError)
  })

  it('turns a declined signature into WalletDeclinedError', async () => {
    api.signTransaction.mockResolvedValue({ signedTxXdr: '', signerAddress: '', error: DECLINED })
    await expect(signXdr('XDR', { networkPassphrase: TESTNET.networkPassphrase, address: OWNER })).rejects.toBeInstanceOf(WalletDeclinedError)
  })

  it('reads the live account; an empty address means locked or no access', async () => {
    await expect(readLiveWallet()).resolves.toEqual({ address: OWNER, networkPassphrase: TESTNET.networkPassphrase })
    api.getAddress.mockResolvedValue({ address: '' })
    await expect(readLiveWallet()).resolves.toEqual({ address: '', networkPassphrase: TESTNET.networkPassphrase })
  })

  it('does not restore a session from a locked wallet', async () => {
    api.getAddress.mockResolvedValue({ address: '' })
    await expect(getConnectedWallet()).resolves.toBeNull()
  })
})
