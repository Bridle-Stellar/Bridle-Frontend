import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseTokenDecimalsConfig } from './tokens'

const UNKNOWN = 'CAUNKNOWNTOKENAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
const WHOLE = 'CAWHOLEUNITSTOKENAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
const SIX = 'CASIXDECIMALSTOKENAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'

describe('parseTokenDecimalsConfig', () => {
  it('reads a JSON map of contract ID -> decimals', () => {
    expect(parseTokenDecimalsConfig(`{"${WHOLE}":0,"${SIX}":6}`)).toEqual({ [WHOLE]: 0, [SIX]: 6 })
  })

  it('treats empty, malformed, or non-object config as no extra tokens', () => {
    expect(parseTokenDecimalsConfig(undefined)).toEqual({})
    expect(parseTokenDecimalsConfig('')).toEqual({})
    expect(parseTokenDecimalsConfig('{not json')).toEqual({})
    expect(parseTokenDecimalsConfig('[7]')).toEqual({})
    expect(parseTokenDecimalsConfig('7')).toEqual({})
  })

  it('drops entries that are not a whole number in range, instead of coercing them', () => {
    expect(parseTokenDecimalsConfig(`{"a":"7","b":-1,"c":2.5,"d":39,"e":null,"f":18}`)).toEqual({ f: 18 })
  })
})

describe('token registry (with VITE_TOKEN_DECIMALS)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  async function loadWith(config: string) {
    vi.stubEnv('VITE_TOKEN_DECIMALS', config)
    vi.resetModules()
    return import('./tokens')
  }

  it('knows native XLM as 7 decimals with no config at all', async () => {
    const tokens = await loadWith('')
    expect(tokens.isKnownToken('native')).toBe(true)
    expect(tokens.decimalsFor('native')).toBe(7)
    expect(tokens.symbolFor('native')).toBe('XLM')
  })

  it("knows native XLM's Stellar Asset Contract ID for the configured network (how Bridle Backend v0.2 reports it)", async () => {
    const tokens = await loadWith('')
    // Testnet is the default network; this is native XLM's contract ID on testnet.
    expect(tokens.NATIVE_XLM_CONTRACT_ID).toBe('CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC')
    expect(tokens.decimalsFor(tokens.NATIVE_XLM_CONTRACT_ID)).toBe(7)
    expect(tokens.symbolFor(tokens.NATIVE_XLM_CONTRACT_ID)).toBe('XLM')
    // Mainnet's XLM contract is a different ID, so it is not treated as XLM on a testnet dashboard.
    expect(tokens.isKnownToken('CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA')).toBe(false)
  })

  it('config cannot change the scale of the native XLM contract', async () => {
    const tokens = await loadWith('{"CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC":2}')
    expect(tokens.decimalsFor('CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC')).toBe(7)
  })

  it('returns null — never a fallback guess — for a token it has not been told about', async () => {
    const tokens = await loadWith('')
    expect(tokens.isKnownToken(UNKNOWN)).toBe(false)
    expect(tokens.decimalsFor(UNKNOWN)).toBeNull()
  })

  it('accepts operator-verified decimals, including zero', async () => {
    const tokens = await loadWith(`{"${WHOLE}":0}`)
    expect(tokens.isKnownToken(WHOLE)).toBe(true)
    expect(tokens.decimalsFor(WHOLE)).toBe(0)
  })

  it('does not let config redefine native XLM', async () => {
    const tokens = await loadWith('{"native":2}')
    expect(tokens.decimalsFor('native')).toBe(7)
  })

  it('does not treat inherited object keys as known tokens', async () => {
    const tokens = await loadWith('')
    expect(tokens.isKnownToken('toString')).toBe(false)
    expect(tokens.decimalsFor('constructor')).toBeNull()
  })

  it('shortens long contract IDs for display without inventing a symbol', async () => {
    const tokens = await loadWith('')
    expect(tokens.symbolFor(UNKNOWN)).toBe('CAUN…AAAA')
  })
})
