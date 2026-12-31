# Content Security Policy (CSP)

`index.html` enforces a strict Content Security Policy to mitigate XSS, data exfiltration, and clickjacking.

| Directive | Value | Justification |
|---|---|---|
| `default-src` | `'self'` | Fallback denying all external origins unless explicitly allowed. |
| `script-src` | `'self'` | Only first-party bundled scripts may execute (`'unsafe-inline'` and `'unsafe-eval'` are forbidden). |
| `style-src` | `'self' 'unsafe-inline'` | Allows first-party stylesheets and runtime component inline styles. |
| `img-src` | `'self' data:` | Allows local assets and inline SVG/data-URI icons. |
| `font-src` | `'self'` | Restricts font loading to first-party assets. |
| `connect-src` | `'self' https://*.stellar.org https://*.stellar.network` | Permits API/relay calls to same-origin and Stellar RPC/Horizon endpoints. |
| `object-src` | `'none'` | Disables legacy plugins (Flash, Java, etc.). |
| `base-uri` | `'self'` | Prevents `<base>` tag injection. |
| `form-action` | `'self'` | Prevents form submissions to external origins. |
| `frame-ancestors` | `'none'` | Prevents clickjacking via iframe embedding. |
