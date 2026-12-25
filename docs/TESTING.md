# Testing

Two layers, both mocked — you don't need a running Bridle Backend or
Freighter to run any of this.

- **Unit / component** — Vitest + Testing Library + jsdom (`src/**/*.test.*`)
- **End-to-end** — Playwright (`e2e/*.spec.ts`), with the backend and the
  wallet stubbed out

## Commands

```bash
npm run test            # Vitest, single run
npm run test:watch      # Vitest in watch mode
npm run test:coverage   # Vitest with the coverage floor enforced
npm run test:e2e        # Playwright (first time: npx playwright install chromium)
```

`npm run test:e2e` starts two dev servers for you (see
`playwright.config.ts`): the normal dev server on :5173 for the `chromium`
project, and a production demo build served by `vite preview` on :5174 for
the `demo` project — the demo specs also exercise the build-time CSP, which
the dev server doesn't apply.

## Unit and component tests

Page and hook tests render through the real data layer with only `fetch`
stubbed. The helpers live in `src/test/`:

- `renderWithProviders(ui, { wallet, route })` — wraps the component in a
  fresh React Query client (retries off), a memory router, and a fixed
  wallet state. No Freighter involved.
- `connectedWallet(overrides)` — a connected Testnet wallet context; pass
  overrides for disconnected/locked/error states.
- `mockBackend(routes)` — replaces `fetch` with a router keyed on
  `"METHOD /path"` (or just `/path` for GET). Handlers receive the parsed
  `URL` and `RequestInit`, so you can branch on query params. **Unmatched
  paths return 404** — a test can never silently depend on an endpoint it
  didn't set up. Returns the spy if you want to assert on request URLs.
- `mockBackendDown()` — makes `fetch` reject, simulating an unreachable
  backend.
- `json(body, status, headers)` — builds a `Response` for the handlers.
- `fixtures.ts` — `tx()`, `summary()`, `policy()` factories returning
  valid API shapes; override only the fields the test cares about.

`src/test/setup.ts` cleans up after every test: RTL cleanup, unstubbed
globals, restored mocks, and a cleared `localStorage` (alert settings and
dismissals live there).

A typical page test looks like this (from `src/pages/OverviewPage.test.tsx`):

```ts
function happyRoutes(overrides = {}) {
  return {
    '/transactions/summary': () => json(summary()),
    '/transactions': (url: URL) =>
      url.searchParams.get('status') === 'rejected'
        ? json({ items: [tx({ status: 'rejected' })], total: 1, limit: 1, offset: 0 })
        : json({ items: [tx()], total: 1, limit: 8, offset: 0 }),
    '/policy': () => json(policy()),
    ...overrides,
  }
}

it('shows today’s spend against the cap', async () => {
  mockBackend(happyRoutes())
  renderWithProviders(<OverviewPage />)
  expect(await screen.findByText('55 XLM')).toBeInTheDocument()
})
```

Things to keep in mind:

- **Amounts are integers in the smallest unit** (stroops for XLM), never
  display decimals — `fixtures.ts` follows this, and so should your tests.
- **Errors go through `describeError`** (`src/lib/userMessage.ts`). Assert
  on the plain-language message the owner sees, and assert the raw
  `err.message` / status code is *not* rendered.
- **Never default safety state.** If the backend can't confirm the kill
  switch or a policy value, the UI must say so — test that fallback
  explicitly (see the "can't confirm policy" test in
  `OverviewPage.test.tsx`).
- The **coverage floor only goes up**. Thresholds live in
  `vite.config.ts` under `test.coverage.thresholds`; if your PR raises
  coverage, raise the thresholds to just under the new numbers in the same
  PR. Never lower them to get CI green.

## End-to-end tests

Playwright specs in `e2e/` run against the real app in a real browser, with
two seams replacing the outside world:

- **Backend** — `page.route('**/path', ...)` intercepts API calls and
  fulfills them with canned JSON, same shapes as `fixtures.ts`.
- **Wallet** — `page.addInitScript` sets `window.__BRIDLE_TEST_WALLET__`
  before app code runs (see the doc comment in `src/lib/freighter.ts`).
  Do this in `beforeEach`, before navigation.

Specs are split by filename: `demo-*.spec.ts` runs in the `demo` project
against the production demo build on :5174; everything else runs in the
`chromium` project against the dev server on :5173.

Accessibility is enforced in CI: every screen must stay at **0 serious or
critical axe violations** in both colour schemes (`e2e/demo-a11y.spec.ts`).
Run it locally with `A11Y_REPORT_ONLY=1` to print violation counts without
failing, which is handy when you're working through a screen.

Traces are recorded on first retry (`trace: 'on-first-retry'` in
`playwright.config.ts`), so a flaky failure leaves a replay under
`test-results/` — open one with `npx playwright show-trace <trace.zip>` to
step through what the browser did.
