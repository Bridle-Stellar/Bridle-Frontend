import { describe, expect, it } from 'vitest'
import { buildCsp, cspPlugin, originOf } from './csp.ts'

describe('buildCsp', () => {
  it('locks the demo build to same-origin with no unsafe-* sources', () => {
    const csp = buildCsp({ demo: true, apiUrl: 'https://api.example.com', rpcUrl: 'https://rpc.example.com' })
    expect(csp).toContain("connect-src 'self'")
    expect(csp).not.toContain('example.com')
    expect(csp).not.toContain('unsafe')
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("script-src 'self'")
  })

  it('allows only the configured backend and RPC origins for real builds', () => {
    const csp = buildCsp({ demo: false, apiUrl: 'http://localhost:8000/api/', rpcUrl: 'https://soroban-testnet.stellar.org' })
    expect(csp).toContain("connect-src 'self' http://localhost:8000 https://soroban-testnet.stellar.org")
    expect(csp).not.toContain('unsafe')
  })

  it('ignores URLs that are missing or not http(s)', () => {
    const csp = buildCsp({ demo: false, apiUrl: 'javascript:alert(1)', rpcUrl: undefined })
    expect(csp).toContain("connect-src 'self';")
  })
})

describe('originOf', () => {
  it('reduces a URL to its origin', () => {
    expect(originOf('https://soroban-testnet.stellar.org/rpc?x=1')).toBe('https://soroban-testnet.stellar.org')
    expect(originOf('not a url')).toBeNull()
    expect(originOf('ftp://example.com')).toBeNull()
  })
})

describe('cspPlugin', () => {
  it('injects the policy as the first tag in <head>, for builds only', () => {
    const plugin = cspPlugin({ demo: true })
    expect(plugin.apply).toBe('build')
    const html = plugin.transformIndexHtml('<html><head><script src="/x.js"></script></head></html>')
    expect(html.indexOf('Content-Security-Policy')).toBeGreaterThan(-1)
    expect(html.indexOf('Content-Security-Policy')).toBeLessThan(html.indexOf('<script'))
  })
})
