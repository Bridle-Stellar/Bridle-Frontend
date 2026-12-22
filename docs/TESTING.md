# Testing Guide

This guide explains which kind of test to write in Bridle Frontend, how to run each suite, and how to use the shared fixtures and `fetch` mocks in `src/test/`.

## Choosing the right test type

| What you changed | Test type | Location | Runner |
| --- | --- | --- | --- |
| Pure helpers, decimal math, address validation, error mapping, API clients | Unit test | `src/lib/*.test.ts`, `src/api/*.test.ts` | Vitest |
| Presentational components and form/dialog interactions | Component test | `src/components/**/*.test.tsx` | Vitest + Testing Library |
| Full screens, React Query hooks, error/loading/safety states | Page / integration test | `src/pages/*.test.tsx`, `src/hooks/*.test.ts` | Vitest + Testing Library + `mockFetch` |
| End-to-end flows, routing, CSP, keyboard navigation, axe accessibility | E2E test | `e2e/*.spec.ts` | Playwright |

Prefer the lowest level that proves the behaviour:
- Use **unit tests** for pure logic (`src/lib/`, `src/api/`).
- Use **page tests** with `renderWithProviders` and `mockBackend` to exercise the real React Query + API client stack with only `fetch` stubbed.
- Use **Playwright** (`e2e/`) for real browser behaviour: routing, focus/keyboard flows, build-time CSP (`e2e/demo-csp.spec.ts`), and WCAG axe checks (`e2e/demo-a11y.spec.ts`).

## Commands

All test commands are defined in `package.json`:

```bash
# Run all Vitest unit, component, and page tests once
npm test

# Run Vitest in watch mode while developing
npm run test:watch

# Run Vitest with v8 coverage and enforce thresholds from vite.config.ts
npm run test:coverage

# Run a single Vitest file
npx vitest run src/pages/OverviewPage.test.tsx

# Run all Playwright E2E + axe tests (first time: npx playwright install chromium)
npm run test:e2e

# Run a single Playwright project or spec file
npx playwright test --project=chromium
npx playwright test --project=demo
npx playwright test e2e/overview.spec.ts

# Print axe violation counts without failing (useful for before/after PR notes)
A11Y_REPORT_ONLY=1 npx playwright test e2e/demo-a11y.spec.ts
```

> **Windows note:** If every Vitest file fails at load with `"Vitest failed to find the current suite"`, re-run from PowerShell or `cmd` instead of Git Bash.

## Shared test helpers (`src/test/`)

Vitest is configured in `vite.config.ts` with `environment: 'jsdom'`, `globals: true`, and `setupFiles: ['./src/test/setup.ts']`.

### Automatic cleanup (`src/test/setup.ts`)

`src/test/setup.ts` registers `@testing-library/jest-dom/vitest` and runs an `afterEach` hook that:
- calls `cleanup()` (unmounts rendered trees)
- calls `vi.unstubAllGlobals()` and `vi.restoreAllMocks()` (restores `fetch` stubs automatically)
- calls `localStorage.clear()` (resets alert settings and dismissals between tests)

You do not need to manually restore `fetch` or clear `localStorage` in individual test files.

### Fixtures (`src/test/fixtures.ts`)

Use the factory helpers in `src/test/fixtures.ts` instead of hand-writing full API payloads:

- Constants: `AGENT`, `DEST_A`, `DEST_B` (valid Stellar public keys)
- `tx(overrides?)` — returns a `TransactionOut` (defaults to an approved `125_000_000` stroops / `12.5 XLM` payment)
- `summary(overrides?)` — returns a `SpendSummary` (defaults to `550_000_000` spent of `1_000_000_000` cap)
- `policy(overrides?)` — returns a `PolicyState` (defaults to `1000000000` daily cap, `250000000` per-call max, `kill_switch_active: false`, one allowlist entry)

Every monetary field uses integer stroops (smallest token unit), matching Bridle Backend.

### Stubbing `fetch` (`src/test/mockFetch.ts`)

`src/test/mockFetch.ts` stubs global `fetch` without mocking React Query or `src/api/*`:

- `json(body, status = 200, headers = {})` — builds a JSON `Response`.
- `mockBackend(routes)` — routes requests by `"METHOD /path"` (e.g. `'POST /policy'`) or `"/path"` (any method). Unmatched paths return `404` so tests never silently depend on unconfigured endpoints. Returns the `vi.fn` spy so you can assert on request URLs or call counts.
- `mockBackendDown()` — rejects `fetch` with `new TypeError('Failed to fetch')` to simulate an offline backend or CORS failure.

### Rendering with providers (`src/test/renderWithProviders.tsx`)

`renderWithProviders(ui, { wallet, route })` wraps a component in:
- a fresh `QueryClient` with `retry: false` on queries and mutations
- `WalletContext.Provider` using `connectedWallet()` by default (no Freighter extension needed)
- `MemoryRouter` initialized to `route` (defaults to `'/'`)

Use `connectedWallet(overrides)` to test disconnected, locked, or wrong-network wallet states.

## Examples from the repo

### Page test with `mockBackend`, `fixtures`, and `renderWithProviders`

From `src/pages/OverviewPage.test.tsx`:

```tsx
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { json, mockBackend, mockBackendDown } from '../test/mockFetch'
import { policy, summary, tx } from '../test/fixtures'
import { renderWithProviders } from '../test/renderWithProviders'
import { OverviewPage } from './OverviewPage'

function happyRoutes(overrides: Record<string, (url: URL) => Response> = {}) {
  return {
    '/transactions/summary': () => json(summary()),
    '/transactions': (url: URL) =>
      url.searchParams.get('status') === 'rejected'
        ? json({ items: [tx({ id: 'r1', status: 'rejected', rejection_reason: 'daily_cap_exceeded' })], total: 1, limit: 1, offset: 0 })
        : json({ items: [tx()], total: 1, limit: 8, offset: 0 }),
    '/policy': () => json(policy()),
    ...overrides,
  }
}

it('shows the emergency-stop banner when the kill switch is on', async () => {
  mockBackend(happyRoutes({ '/policy': () => json(policy({ kill_switch_active: true })) }))
  renderWithProviders(<OverviewPage />)
  expect(await screen.findByText('Emergency stop is ON — no payments can go through')).toBeInTheDocument()
})

it('shows a plain-language error with a retry when the backend is unreachable', async () => {
  mockBackendDown()
  renderWithProviders(<OverviewPage />)
  expect(await screen.findByText("Can't reach Bridle right now")).toBeInTheDocument()
})
```

### Playwright E2E test

`playwright.config.ts` defines two projects:
- **`chromium`** (`http://localhost:5173`, `npm run dev`): runs non-demo specs such as `e2e/overview.spec.ts` and `e2e/network.spec.ts`. These inject `window.__BRIDLE_TEST_WALLET__` via `page.addInitScript` and intercept backend requests with `page.route(...)`.
- **`demo`** (`http://localhost:5174`, `npm run build:demo` + `vite preview --mode demo`): runs `e2e/demo*.spec.ts` against the production demo build, including CSP checks (`e2e/demo-csp.spec.ts`) and light/dark WCAG axe scans (`e2e/demo-a11y.spec.ts`).

From `e2e/overview.spec.ts`:

```ts
await page.addInitScript((wallet) => {
  ;(window as unknown as { __BRIDLE_TEST_WALLET__: unknown }).__BRIDLE_TEST_WALLET__ = wallet
}, FAKE_WALLET)

await page.route('**/policy', (route) =>
  route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }),
)
```

## Coverage floor

Coverage thresholds live in `vite.config.ts` under `test.coverage.thresholds`. They only ever move up: if your PR raises coverage, bump the thresholds to just under the new numbers in the same PR. Never lower them to make CI pass.
