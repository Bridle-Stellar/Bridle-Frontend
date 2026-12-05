/**
 * Thin fetch wrapper around Bridle Backend's REST API. Every read in this
 * app goes through here — the frontend never talks to Soroban RPC directly
 * for reads (policy writes are the one exception, and even those only
 * touch the chain with a transaction this backend already built; see
 * src/lib/freighter.ts).
 */

const BASE_URL = (import.meta.env.VITE_BRIDLE_API_URL ?? 'http://localhost:8000').replace(/\/+$/, '')

/** Backend reachable, but responded with a non-2xx status. */
export class ApiError extends Error {
  status: number
  body: unknown
  /** Seconds from a Retry-After header (sent with 429 by Bridle Backend v0.2+), when present and numeric. */
  retryAfterSeconds: number | null

  constructor(status: number, message: string, body?: unknown, retryAfterSeconds: number | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
    this.retryAfterSeconds = retryAfterSeconds
  }
}

/** Could not reach the backend at all (offline, DNS failure, CORS, etc). */
export class NetworkError extends Error {
  constructor(cause?: unknown) {
    super("Can't reach Bridle Backend right now.")
    this.name = 'NetworkError'
    this.cause = cause
  }
}

type QueryValue = string | number | boolean | undefined | null

function buildQuery(params?: Record<string, QueryValue>): string {
  if (!params) return ''
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // Demo builds never touch the network — see src/demo/demoMode.ts. Uses the
  // raw compile-time constant (not DEMO_MODE) so the bundler can drop the
  // mock from real builds entirely.
  if (__BRIDLE_DEMO_MODE__) {
    const { demoRequest } = await import('../demo/mockBackend')
    return demoRequest<T>(path, init)
  }

  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    })
  } catch (err) {
    throw new NetworkError(err)
  }

  if (!res.ok) {
    let body: unknown
    try {
      body = await res.json()
    } catch {
      // Non-JSON error body (e.g. a proxy's HTML error page) — leave undefined.
    }
    const retryAfter = Number(res.headers.get('Retry-After'))
    throw new ApiError(
      res.status,
      `Bridle Backend request to ${path} failed with ${res.status}`,
      body,
      Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : null,
    )
  }

  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export function apiGet<T>(path: string, params?: Record<string, QueryValue>): Promise<T> {
  return request<T>(`${path}${buildQuery(params)}`)
}

export function apiPost<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: 'POST', body: JSON.stringify(body) })
}
