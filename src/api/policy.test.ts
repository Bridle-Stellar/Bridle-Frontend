import { describe, expect, it } from 'vitest'
import { json, mockBackend } from '../test/mockFetch'
import { MalformedPolicyError, getPolicyState, parsePolicyJson, previewPolicySpend } from './policy'

const V02_POLICY = `{
  "owner": "GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ",
  "agents": ["GBIKNGCKV37DYFTXGEPCNWEKBYH5ZWYA5K2WB62BJGR4M5YKSENNPUIX"],
  "token": "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  "daily_cap": 90071992547409930,
  "per_call_max":250000000,
  "kill_switch_active": false,
  "allowlist": [{"destination": "GA3TOQO3RYBVTUAV2HRPSSMAZTCDUUWPNDTPSLI5N3BPE5PTNXKS4WSO", "category": "says \\"daily_cap\\": 5"}],
  "spent_today": 0,
  "remaining_today": -12,
  "period_start": "2026-12-05T00:00:00Z",
  "fetched_at": "2026-12-05T10:00:00Z"
}`

describe('parsePolicyJson', () => {
  it('keeps every digit of v0.2 integer amounts, as decimal strings', () => {
    const policy = parsePolicyJson(V02_POLICY)
    expect(policy.daily_cap).toBe('90071992547409930') // JSON.parse alone would round this
    expect(policy.per_call_max).toBe('250000000')
    expect(policy.spent_today).toBe('0')
    expect(policy.remaining_today).toBe('-12')
    expect(policy.allowlist[0].category).toBe('says "daily_cap": 5')
  })

  it('accepts amounts already sent as strings', () => {
    const policy = parsePolicyJson(V02_POLICY.replace('250000000', '"250000000"'))
    expect(policy.per_call_max).toBe('250000000')
  })

  it('refuses a policy with a missing, fractional or non-numeric amount, or no kill-switch state', () => {
    expect(() => parsePolicyJson(V02_POLICY.replace('"per_call_max":250000000,', ''))).toThrow(MalformedPolicyError)
    expect(() => parsePolicyJson(V02_POLICY.replace('250000000', '2.5'))).toThrow(MalformedPolicyError)
    expect(() => parsePolicyJson(V02_POLICY.replace('250000000', '"lots"'))).toThrow(MalformedPolicyError)
    expect(() => parsePolicyJson(V02_POLICY.replace('"kill_switch_active": false,', ''))).toThrow(MalformedPolicyError)
  })
})

describe('getPolicyState', () => {
  it('asks for a fresh chain read only when told to', async () => {
    const spy = mockBackend({ '/policy': () => new Response(V02_POLICY, { headers: { 'Content-Type': 'application/json' } }) })
    await getPolicyState()
    await getPolicyState({ fresh: true })
    const urls = spy.mock.calls.map(([input]) => new URL(String(input)))
    expect(urls[0].search).toBe('')
    expect(urls[1].searchParams.get('fresh')).toBe('true')
  })

  it('treats a 404 (pre-v0.2 backend) as "not available", and a 502 as an error', async () => {
    mockBackend({})
    await expect(getPolicyState()).resolves.toEqual({ available: false })
    mockBackend({ '/policy': () => json({ detail: { error: 'policy_unavailable', message: 'x' } }, 502) })
    await expect(getPolicyState()).rejects.toMatchObject({ status: 502 })
  })
})

describe('previewPolicySpend', () => {
  it('posts the smallest-unit amount to the preview endpoint and returns its outcome', async () => {
    const response = { outcome: 'blocked', reason: 'per_call_max_exceeded', message: 'Amount exceeds limit.' }
    const spy = mockBackend({ 'POST /policy/preview': () => json(response) })

    await expect(
      previewPolicySpend({
        agent: 'GBIKNGCKV37DYFTXGEPCNWEKBYH5ZWYA5K2WB62BJGR4M5YKSENNPUIX',
        destination: 'GA3TOQO3RYBVTUAV2HRPSSMAZTCDUUWPNDTPSLI5N3BPE5PTNXKS4WSO',
        amount: '250000001',
      }),
    ).resolves.toEqual(response)

    expect(JSON.parse(spy.mock.calls[0][1]?.body as string)).toEqual({
      agent: 'GBIKNGCKV37DYFTXGEPCNWEKBYH5ZWYA5K2WB62BJGR4M5YKSENNPUIX',
      destination: 'GA3TOQO3RYBVTUAV2HRPSSMAZTCDUUWPNDTPSLI5N3BPE5PTNXKS4WSO',
      amount: '250000001',
    })
  })
})
