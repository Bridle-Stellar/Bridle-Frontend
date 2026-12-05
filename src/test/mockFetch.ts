import { vi } from 'vitest'

export type RouteHandler = (url: URL, init?: RequestInit) => Response | Promise<Response>

/** JSON response helper for fetch stubs. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

/**
 * Replaces global fetch with a router over Bridle Backend paths. Unmatched
 * paths 404 so a test never silently depends on an endpoint it didn't set up.
 * Returns the spy so tests can assert on request URLs.
 */
export function mockBackend(routes: Record<string, RouteHandler>) {
  const spy = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
    const handler = routes[`${(init?.method ?? 'GET').toUpperCase()} ${url.pathname}`] ?? routes[url.pathname]
    if (!handler) return json({ detail: 'Not Found' }, 404)
    return handler(url, init)
  })
  vi.stubGlobal('fetch', spy)
  return spy
}

/** Simulates the backend being unreachable (fetch itself rejects, as it does offline or on CORS failure). */
export function mockBackendDown() {
  const spy = vi.fn(async () => {
    throw new TypeError('Failed to fetch')
  })
  vi.stubGlobal('fetch', spy)
  return spy
}
