import { describe, expect, it } from 'vitest'
import { json, mockBackend } from '../test/mockFetch'
import { tx } from '../test/fixtures'
import { collectTransactions, listTransactions } from './transactions'

const rows = (n: number, from = 0) => Array.from({ length: n }, (_, i) => tx({ id: `t${from + i}` }))

function pagedBackend(all: ReturnType<typeof tx>[]) {
  return mockBackend({
    '/transactions': (url) => {
      const limit = Number(url.searchParams.get('limit'))
      const offset = Number(url.searchParams.get('offset'))
      return json({ items: all.slice(offset, offset + limit), total: all.length, limit, offset })
    },
  })
}

describe('collectTransactions', () => {
  it('reads every page for the filters, at most 200 rows a request', async () => {
    const spy = pagedBackend(rows(450))
    const result = await collectTransactions({ status: 'rejected' })
    expect(result.items).toHaveLength(450)
    expect(result.truncated).toBe(false)
    const urls = spy.mock.calls.map(([input]) => new URL(String(input)))
    expect(urls.map((u) => [u.searchParams.get('offset'), u.searchParams.get('limit'), u.searchParams.get('status')])).toEqual([
      ['0', '200', 'rejected'],
      ['200', '200', 'rejected'],
      ['400', '200', 'rejected'],
    ])
  })

  it('stops at maxRows and says the export is partial', async () => {
    pagedBackend(rows(30))
    const result = await collectTransactions({}, { maxRows: 25, pageSize: 10 })
    expect(result.items).toHaveLength(25)
    expect(result).toMatchObject({ total: 30, truncated: true })
  })

  it('drops a row repeated across pages when a new payment shifts the list', async () => {
    let calls = 0
    mockBackend({
      '/transactions': () => {
        calls += 1
        return calls === 1
          ? json({ items: rows(2), total: 4, limit: 2, offset: 0 })
          : json({ items: [tx({ id: 't1' }), tx({ id: 't2' })], total: 4, limit: 2, offset: 2 })
      },
    })
    const result = await collectTransactions({}, { pageSize: 2 })
    expect(result.items.map((t) => t.id)).toEqual(['t0', 't1', 't2'])
  })

  it('handles an empty result', async () => {
    pagedBackend([])
    expect(await collectTransactions({})).toEqual({ items: [], total: 0, truncated: false })
  })

  it('preserves amount precision above 2^53 as string', async () => {
    mockBackend({
      '/transactions': () => new Response('{"items":[{"id":"t1","agent":null,"destination":"GA3TOQO3RYBVTUAV2HRPSSMAZTCDUUWPNDTPSLI5N3BPE5PTNXKS4WSO","token":"native","amount":90071992547409930,"status":"approved","rejection_reason":null,"detail":null,"payment_tx_hash":null,"contract_tx_hash":null,"source":"relay","created_at":"2026-01-01T00:00:00Z"}],"total":1,"limit":50,"offset":0}', { headers: { 'Content-Type': 'application/json' } }),
    })
    const page = await listTransactions()
    expect(page.items[0].amount).toBe('90071992547409930')
  })
})
