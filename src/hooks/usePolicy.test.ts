import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { queryKeys } from '../api/queryKeys'
import { json, mockBackend } from '../test/mockFetch'
import { policy } from '../test/fixtures'
import { refreshPolicyAfterWrite } from './usePolicy'

describe('refreshPolicyAfterWrite', () => {
  it('re-reads the policy with ?fresh=true and puts the new value in the cache', async () => {
    const spy = mockBackend({ '/policy': () => json(policy({ daily_cap: '1500000000' })) })
    const client = new QueryClient()
    client.setQueryData(queryKeys.policy, { available: true, data: policy() })

    await refreshPolicyAfterWrite(client)

    const policyCalls = spy.mock.calls.map(([input]) => new URL(String(input))).filter((u) => u.pathname === '/policy')
    expect(policyCalls.map((u) => u.searchParams.get('fresh'))).toEqual(['true'])
    expect(client.getQueryData(queryKeys.policy)).toMatchObject({ available: true, data: { daily_cap: '1500000000' } })
  })

  it("doesn't throw when the fresh read fails: the write already succeeded", async () => {
    mockBackend({ '/policy': () => json({ detail: { error: 'policy_unavailable', message: 'x' } }, 502) })
    await expect(refreshPolicyAfterWrite(new QueryClient({ defaultOptions: { queries: { retry: false } } }))).resolves.toBeUndefined()
  })
})
