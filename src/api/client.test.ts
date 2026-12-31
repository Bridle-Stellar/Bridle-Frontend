import { describe, expect, it, vi } from 'vitest'
import { json, mockBackend, mockBackendDown } from '../test/mockFetch'
import { ApiError, apiGet, apiPost, NetworkError } from './client'


describe('api client', () => {
  it('drops empty query params and encodes the rest', async () => {
    const spy = mockBackend({ '/transactions': () => json({ ok: true }) })
    await apiGet('/transactions', { status: 'rejected', destination: '', limit: 20, offset: undefined, x: null })
    expect(String(spy.mock.calls[0][0])).toMatch(/\/transactions\?status=rejected&limit=20$/)
  })

  it('posts JSON', async () => {
    const spy = mockBackend({ 'POST /policy/daily-cap': () => json({ xdr: 'X' }) })
    await expect(apiPost('/policy/daily-cap', { daily_cap: '1' })).resolves.toEqual({ xdr: 'X' })
    const init = spy.mock.calls[0][1] as RequestInit
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"daily_cap":"1"}')
  })

  it('wraps a non-2xx response in ApiError with status and parsed body', async () => {
    mockBackend({ '/policy': () => json({ detail: 'nope' }, 500) })
    const err = await apiGet('/policy').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).status).toBe(500)
    expect((err as ApiError).body).toEqual({ detail: 'nope' })
  })

  it('tolerates a non-JSON error body', async () => {
    mockBackend({ '/policy': () => new Response('<html>bad gateway</html>', { status: 502 }) })
    const err = (await apiGet('/policy').catch((e: unknown) => e)) as ApiError
    expect(err.status).toBe(502)
    expect(err.body).toBeUndefined()
  })

  it('returns undefined for 204', async () => {
    mockBackend({ '/x': () => new Response(null, { status: 204 }) })
    await expect(apiGet('/x')).resolves.toBeUndefined()
  })

  it('turns a failed fetch into a NetworkError', async () => {
    mockBackendDown()
    await expect(apiGet('/policy')).rejects.toBeInstanceOf(NetworkError)
  })
})

describe('Retry-After', () => {
  it('is read from a 429 response', async () => {
    mockBackend({ '/x': () => json({}, 429, { 'Retry-After': '7' }) })
    const err = (await apiGet('/x').catch((e: unknown) => e)) as ApiError
    expect(err.retryAfterSeconds).toBe(7)
  })

  it('is null when absent or not a number of seconds', async () => {
    mockBackend({ '/x': () => json({}, 429, { 'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT' }) })
    const err = (await apiGet('/x').catch((e: unknown) => e)) as ApiError
    expect(err.retryAfterSeconds).toBeNull()
  })
})

describe('Bridle Backend v0.2 headers', () => {
  it('keeps X-Request-ID from an error response, and drops one that is not safe to show', async () => {
    mockBackend({ '/x': () => json({}, 500, { 'X-Request-ID': 'a1b2-c3.d_4' }) })
    expect(((await apiGet('/x').catch((e: unknown) => e)) as ApiError).requestId).toBe('a1b2-c3.d_4')
    mockBackend({ '/x': () => json({}, 500, { 'X-Request-ID': '<script>' }) })
    expect(((await apiGet('/x').catch((e: unknown) => e)) as ApiError).requestId).toBeNull()
  })

  it('sends no API key header when none is configured', async () => {
    const spy = mockBackend({ '/transactions': () => json({}) })
    await apiGet('/transactions')
    expect(new Headers((spy.mock.calls[0][1] as RequestInit).headers).has('X-API-Key')).toBe(false)
  })

  it('sends VITE_BRIDLE_API_KEY as X-API-Key when configured', async () => {
    vi.stubEnv('VITE_BRIDLE_API_KEY', '  test-dashboard-key  ')
    vi.resetModules()
    try {
      const fresh = await import('./client')
      const spy = mockBackend({ '/transactions': () => json({}) })
      await fresh.apiGet('/transactions')
      expect(new Headers((spy.mock.calls[0][1] as RequestInit).headers).get('X-API-Key')).toBe('test-dashboard-key')
      expect(fresh.hasApiKey()).toBe(true)
    } finally {
      vi.unstubAllEnvs()
      vi.resetModules()
    }
  })
})
