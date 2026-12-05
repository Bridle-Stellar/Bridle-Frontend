/**
 * Content-Security-Policy for production builds (including the GitHub
 * Pages demo). GitHub Pages can't set response headers, so the policy is
 * injected as a <meta http-equiv="Content-Security-Policy"> tag at build
 * time by `cspPlugin()` below. It is NOT applied to `vite dev`, whose HMR
 * client and React Refresh preamble rely on inline scripts.
 *
 * Everything is 'self'-only, with no 'unsafe-inline' and no 'unsafe-eval'
 * anywhere. Inline `style` props set by React/Recharts go through the CSSOM
 * (element.style), which style-src does not restrict.
 *
 * Known limits of a <meta> CSP (documented in README, "Security headers"):
 *  - `frame-ancestors`, `report-uri` and `sandbox` are ignored in <meta>,
 *    so clickjacking protection needs a real response header from whatever
 *    serves a non-Pages deployment.
 */

export interface CspOptions {
  /** Demo builds never touch the network (see src/demo/demoMode.ts), so connect-src stays 'self'. */
  demo: boolean
  /** Bridle Backend base URL (VITE_BRIDLE_API_URL). Ignored for demo builds. */
  apiUrl?: string
  /** Soroban RPC URL (VITE_SOROBAN_RPC_URL). Ignored for demo builds. */
  rpcUrl?: string
}

/** Returns the URL's origin, or null if it isn't an absolute http(s) URL. */
export function originOf(url: string | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    return parsed.origin
  } catch {
    return null
  }
}

export function buildCsp({ demo, apiUrl, rpcUrl }: CspOptions): string {
  const connect = new Set<string>(["'self'"])
  if (!demo) {
    for (const origin of [originOf(apiUrl), originOf(rpcUrl)]) {
      if (origin) connect.add(origin)
    }
  }

  const directives: Array<[string, string[]]> = [
    ['default-src', ["'self'"]],
    ['script-src', ["'self'"]],
    ['style-src', ["'self'"]],
    ['img-src', ["'self'", 'data:']],
    ['font-src', ["'self'"]],
    ['connect-src', [...connect]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'none'"]],
  ]
  return directives.map(([name, values]) => `${name} ${values.join(' ')}`).join('; ')
}

/** Minimal shape of the Vite plugin we return, so this file doesn't need Vite's types. */
interface HtmlPlugin {
  name: string
  apply: 'build'
  transformIndexHtml: (html: string) => string
}

export function cspPlugin(options: CspOptions): HtmlPlugin {
  const policy = buildCsp(options)
  return {
    name: 'bridle-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const tag = `<meta http-equiv="Content-Security-Policy" content="${policy}" />`
      // Must come before any script/style so it governs them.
      return html.replace(/<head>/i, `<head>\n    ${tag}`)
    },
  }
}
