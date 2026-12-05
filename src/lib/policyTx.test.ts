import { Networks } from '@stellar/stellar-sdk'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NetworkMismatchError } from './network'
import { signAndSubmitPolicyTx } from './policyTx'

const freighter = vi.hoisted(() => ({ readLiveWallet: vi.fn(), signXdr: vi.fn() }))
vi.mock('./freighter', () => freighter)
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
