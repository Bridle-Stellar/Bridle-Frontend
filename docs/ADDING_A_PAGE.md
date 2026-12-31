# Adding a new page

This guide walks through adding a screen to Bridle Frontend. It uses the
existing Settings page as the example. The same steps were tested by
creating a throwaway page, routing to it, testing it, then removing it.

## How a page fits in

A page is the wiring layer. It reads data from hooks, shows loading and
error states, and passes plain props to presentational components.

```
pages -> hooks/components -> api/lib
```

- `src/pages/` — screen components. They call hooks and render components.
  No direct `fetch` calls, and no layout code from `AppShell`.
- `src/hooks/` — React Query reads and policy-write mutations. Pages get
  data only through hooks.
- `src/components/` — presentational components, grouped by screen
  (`common/` is shared). No data fetching.
- `src/lib/` and `src/api/` — pure helpers and typed API clients. They
  must not import React, `components/` or `pages/`.

## 1. Create the page

Use a named export, like every existing page. Put the screen component in
`src/pages/<Name>Page.tsx`.

For example, `SettingsPage` (`src/pages/SettingsPage.tsx`) reads policy
state with `usePolicyState()` and wires the agent controls to
`useSignAndSubmitPolicyTx()`. Follow the same shape:

- Call the hook at the top of the component.
- Render `<LoadingState label="…" />` while the first read is loading.
- Render `<ErrorState message={describeError(error)} onRetry={() => refetch()} />`
  when the read fails. Every error shown to an owner goes through
  `describeError` (`src/lib/userMessage.ts`). Never render `err.message`
  directly.
- Never default safety-critical state (the emergency stop or any policy
  value). If the backend cannot confirm it, show that it cannot confirm
  it. See `PolicyUnavailableNotice` and `KillSwitchBanner`.
- Render money only with `<MoneyAmount amount={…} token={…} />`, and
  convert only with `src/lib/decimal.ts` (`decimal.js`). No float math and
  no bare numbers for amounts.
- Keep the screen's main heading as an `<h1>`.
- If the page triggers a policy change, show old -> new in a
  `ConfirmDialog` before asking for a signature.

A new page is a single file. Put reusable pieces in
`src/components/<screen>/` only when a second screen needs them, or when
`src/pages/` becomes hard to read.

## 2. Register the route (lazy-loaded)

Routes live in `src/App.tsx`, inside the `<Route element={<AppShell />}>`
group. The connect gate stays outside that group.

Every page is loaded lazily with `React.lazy`. Do not add an eager import
for a page. `React.lazy` expects a default export, so adapt the page's
named export:

```tsx
// src/App.tsx
import { lazy, Suspense } from 'react'

const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })))
```

Then add the `<Route>` inside the `AppShell` group:

```tsx
<Route path="reports" element={<ReportsPage />} />
```

The `<Routes>` element is wrapped in one `<Suspense fallback={<LoadingState label="Loading page…" />}>`.
Keep that single Suspense boundary instead of adding one per route.
`AppShell` and `ConnectWallet` stay eager because they are the first
paint; only pages are split.

Unknown paths already redirect to `/` with
`<Route path="*" element={<Navigate to="/" replace />} />`. Do not add
another catch-all.

To make the page reachable from the header, add it to `NAV_ITEMS` in
`src/components/layout/AppShell.tsx`:

```tsx
{ to: '/reports', label: 'Reports', end: false },
```

Use `end: true` only for the index route. If the page lives in the demo
build too, add fixtures or handlers in `src/demo/mockBackend.ts` so demo
mode never shows an empty screen.

## 3. Add page tests

Page tests live next to the page as `src/pages/<Name>Page.test.tsx`. Use
`renderWithProviders` and `mockBackend`/`mockBackendDown` from
`src/test/`. Do not mock hooks: render through the real data layer and
stub only `fetch`, so query keys, parsing and error mapping are covered.

A typical page test looks like this (see
`src/pages/OverviewPage.test.tsx` for the full pattern):

```tsx
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { json, mockBackend, mockBackendDown } from '../test/mockFetch'
import { policy, summary, tx } from '../test/fixtures'
import { renderWithProviders } from '../test/renderWithProviders'
import { ReportsPage } from './ReportsPage'

describe('ReportsPage', () => {
  it('shows a loading state first, then the data', async () => {
    mockBackend({
      '/transactions/summary': () => json(summary()),
      '/transactions': () => json({ items: [tx()], total: 1, limit: 8, offset: 0 }),
      '/policy': () => json(policy()),
    })
    renderWithProviders(<ReportsPage />)
    expect(screen.getByText('Loading reports…')).toBeInTheDocument()
    expect(await screen.findByText('55 XLM')).toBeInTheDocument()
  })

  it('shows a plain-language error with retry when the backend is down', async () => {
    mockBackendDown()
    renderWithProviders(<ReportsPage />)
    expect(await screen.findByText("Can't reach Bridle right now")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
```

Cover the behaviour an owner depends on:

- loading then the main data,
- the plain-language error and retry path,
- safety-critical state (never shown as a default when unreadable),
- amounts rendering with their token symbol,
- any confirm step before a signature.

The coverage floor in `vite.config.ts` only goes up. If your page and
tests raise coverage, raise the thresholds to just under the new numbers
in the same PR. Never lower them.

## 4. Accessibility expectations

Every screen must stay at **0 serious or critical axe violations** in
both light and dark colour schemes. `e2e/demo-a11y.spec.ts` checks every
demo screen with axe-core (WCAG 2.0, 2.1 and 2.2 A/AA rules).

- Use the shared components for status colours, money, cards, dialogs
  and states. Status is never shown by colour alone: pills carry text.
- Label every input. Use a visible label, or `aria-label` when the design
  has no room for one, as `AmountLimitCard` does.
- Give loading and error regions text that a screen reader can announce.
- Before every signature, use `ConfirmDialog`. It traps focus, starts on
  Cancel, closes on Escape and returns focus to the button that opened it.
- Test keyboard behaviour and colour contrast in both schemes. Run
  `A11Y_REPORT_ONLY=1 npm run test:e2e` to print violation counts without
  failing while you work.

If the new page is part of the demo build, add it to the axe scan in
`e2e/demo-a11y.spec.ts` so CI covers it. If it has a confirm dialog or
keyboard flow, add the flow to `e2e/demo-keyboard.spec.ts`.

## 5. Update docs and run checks

Update `README.md` if the screen list or setup changes. Then run all of
the PR checks:

```bash
npm run lint
npm run typecheck
npm run test:coverage
npm run build
npm run test:e2e   # needed when the UI, routes or demo data changed
```

`npm run test:e2e` starts the dev server and the production demo build,
then runs Playwright and axe. All checks must pass before review.
