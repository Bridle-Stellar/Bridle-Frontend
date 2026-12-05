import { Networks } from '@stellar/stellar-sdk'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NetworkMismatchError } from './network'
import { signAndSubmitPolicyTx } from './policyTx'

const freighter = vi.hoisted(() => ({ readLiveWallet: vi.fn(), signXdr: vi.fn() }))
vi.mock('./freighter', async (importOriginal) => ({ ...(await importOriginal<typeof import('./freighter')>()), ...freighter }))
const submit = vi.hoisted(() => ({ submitSignedXdr: vi.fn() }))
vi.mock('./submitTx', () => submit)

const OWNER = 'GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ'
const wallet = { address: OWNER, networkPassphrase: Networks.TESTNET }
const envelope = (network_passphrase = Networks.TESTNET) => ({ xdr: 'UNSIGNED', network_passphrase, description: 'set_daily_cap' })

describe('signAndSubmitPolicyTx', () => {
  beforeEach(() => {
    freighter.readLiveWallet.mockResolvedValue({ address: OWNER, networkPassphrase: Networks.TESTNET })
    freighter.signXdr.mockResolvedValue('SIGNED')
    submit.submitSignedXdr.mockResolvedValue({ hash: 'abc' })
  })

  it('builds, has the owner sign in Freighter, then submits', async () => {
    const build = vi.fn().mockResolvedValue(envelope())
    await expect(signAndSubmitPolicyTx(build, wallet)).resolves.toEqual({ hash: 'abc' })
    expect(freighter.signXdr).toHaveBeenCalledWith('UNSIGNED', { networkPassphrase: Networks.TESTNET, address: OWNER })
    expect(submit.submitSignedXdr).toHaveBeenCalledWith('SIGNED', Networks.TESTNET)
  })

  it('refuses before even building when the session wallet is on another network', async () => {
    const build = vi.fn()
    await expect(signAndSubmitPolicyTx(build, { ...wallet, networkPassphrase: Networks.PUBLIC })).rejects.toBeInstanceOf(NetworkMismatchError)
    expect(build).not.toHaveBeenCalled()
    expect(freighter.signXdr).not.toHaveBeenCalled()
  })

  it('refuses to sign if Freighter switched networks mid-session', async () => {
    freighter.readLiveWallet.mockResolvedValue({ address: OWNER, networkPassphrase: Networks.PUBLIC })
    await expect(signAndSubmitPolicyTx(vi.fn().mockResolvedValue(envelope()), wallet)).rejects.toBeInstanceOf(NetworkMismatchError)
    expect(freighter.signXdr).not.toHaveBeenCalled()
  })

  it('refuses to sign a transaction the backend built for another network', async () => {
    await expect(signAndSubmitPolicyTx(vi.fn().mockResolvedValue(envelope(Networks.PUBLIC)), wallet)).rejects.toBeInstanceOf(NetworkMismatchError)
    expect(freighter.signXdr).not.toHaveBeenCalled()
    expect(submit.submitSignedXdr).not.toHaveBeenCalled()
  })
})

describe('signAndSubmitPolicyTx wallet state', () => {
  beforeEach(() => {
    freighter.signXdr.mockResolvedValue('SIGNED')
    submit.submitSignedXdr.mockResolvedValue({ hash: 'abc' })
  })

  it('refuses to sign while Freighter is locked', async () => {
    const { WalletLockedError } = await vi.importActual<typeof import('./freighter')>('./freighter')
    freighter.readLiveWallet.mockResolvedValue({ address: '', networkPassphrase: Networks.TESTNET })
    const err = await signAndSubmitPolicyTx(vi.fn().mockResolvedValue(envelope()), wallet).catch((e: unknown) => e)
    expect((err as Error).name).toBe(new WalletLockedError().name)
    expect(freighter.signXdr).not.toHaveBeenCalled()
  })

  it('refuses to sign if Freighter switched to another account mid-session', async () => {
    freighter.readLiveWallet.mockResolvedValue({ address: 'GBIKNGCKV37DYFTXGEPCNWEKBYH5ZWYA5K2WB62BJGR4M5YKSENNPUIX', networkPassphrase: Networks.TESTNET })
    const err = await signAndSubmitPolicyTx(vi.fn().mockResolvedValue(envelope()), wallet).catch((e: unknown) => e)
    expect((err as Error).name).toBe('AccountChangedError')
    expect(freighter.signXdr).not.toHaveBeenCalled()
  })
})
