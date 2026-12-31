# Contributing to Bridle Frontend

Thanks for helping out. Bridle Frontend is the owner-facing dashboard for
Bridle: it reads spend data from Bridle Backend and lets an owner change
their agent's spending policy, signing every change with Freighter.
Because it handles money and wallet signatures, a few rules below are
stricter than in a typical React app.

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
To report a security problem, follow [SECURITY.md](SECURITY.md) instead of
opening a public issue. For demo deployments and versioned releases, see
[docs/RELEASING.md](docs/RELEASING.md).

## Setup

Requires Node.js 22.12 or newer.

```bash
npm install
cp .env.example .env   # placeholders only; never commit .env
npm run dev
```

You need a running [Bridle Backend](https://github.com/Bridle-Stellar/Bridle-Backend)
for real data. For UI work and tests, the Playwright suite mocks the
backend and the wallet, so you don't need either.

## Checks

Run all of these before opening a PR. CI runs the same commands.

```bash
npm run lint       # oxlint
npm run typecheck  # tsc -b
npm run test:coverage  # Vitest + Testing Library, with the coverage floor
npm run build      # production build
npm run test:e2e   # Playwright + axe (first time: npx playwright install chromium)
npm audit --audit-level=high
```

### Pre-commit hooks

`pre-commit` runs the fast checks from CI on the files you are about to
commit, so lint and type errors show up before a CI round trip.

```bash
pipx install pre-commit   # or: pip install --user pre-commit
pre-commit install        # writes .git/hooks/pre-commit
```

The hooks live in `.pre-commit-config.yaml` and cover the two cheap CI
steps:

- **oxlint** runs `oxlint` over the staged JavaScript/TypeScript files with
  the repo's `.oxlintrc.json`, the same rules as `npm run lint`.
- **typecheck** runs `npm run typecheck` (`tsc -b`) whenever a `.ts`/`.tsx`
  file is staged. `tsc -b` is project-wide and incremental, so it is quick
  after the first run.

Everything else CI runs (unit tests with coverage, build, bundle budget,
e2e, `npm audit`) is too slow for a commit hook; run those yourself before
opening a PR, as listed above. To check the whole tree instead of only the
staged files, run `pre-commit run --all-files`. If a hook is wrong and you
really need to commit anyway, `git commit --no-verify` skips it; CI still
runs the same checks.

### Security lint rules

`npm run lint` forbids unsafe dynamic HTML and string evaluation:

- `dangerouslySetInnerHTML` is not allowed. Do not render untrusted HTML or
  add a lint suppression; use React elements and text instead.
- `eval()` and other direct string evaluation covered by oxlint's `no-eval`
  rule are not allowed.

These rules are configured in `.oxlintrc.json` and run by CI. Violations fail
both local lint runs and pull requests.

### Tests

See [docs/TESTING.md](docs/TESTING.md) for a guide to choosing the right test
type, running each suite, and using the fixtures and `fetch` mocks in
`src/test/`.

- **The coverage floor only goes up.** The thresholds in `vite.config.ts`
  (`test.coverage.thresholds`) fail CI if coverage drops. If your PR raises
  coverage, raise the thresholds to just under the new numbers in the same
  PR. Never lower them to get CI green. We aren't chasing 100%: test the
  behaviour an owner depends on (amounts, signing, safety state, error
  messages), not lines.
- Page tests render through the real data layer with only `fetch`
  stubbed: use `renderWithProviders` and `mockBackend` from `src/test/`.
- For component folder conventions and copyable component/test templates,
  see [Adding a component and testing it](docs/ADDING_COMPONENTS.md).
- Every error shown in the UI goes through `describeError`
  (`src/lib/userMessage.ts`). Never render `err.message` directly.
- Every screen must stay at **0 serious/critical axe violations** in both
  colour schemes (`e2e/demo-a11y.spec.ts`). Run it with
  `A11Y_REPORT_ONLY=1` to print counts without failing.
  See [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) for how to run the
  checks locally, the screens they cover, and the keyboard rules.
- **Windows note:** if *every* test file fails at load with "Vitest failed
  to find the current suite", re-run from PowerShell or cmd. We've only seen
  this when Vitest is launched from Git Bash on Windows, usually right after
  adding test files. It isn't a test failure.

## Claiming an issue

1. Comment on the issue saying you'd like to take it, with a one-line
   description of your approach. Wait for a maintainer to assign you
   before starting. Unassigned PRs for already-claimed issues may be closed.
2. If you go quiet for 7 days without a draft PR or an update, the issue
   may be reassigned.
3. Issues labeled `good first issue` are scoped to need little Bridle or
   Stellar background. `complexity:` labels give a rough size.

## Branches and pull requests

- Branch from `main`, named `<type>/<short-description>`, for example
  `feat/allowlist-labels`, `fix/kill-switch-banner`, `docs/first-agent-guide`.
  Types: `feat`, `fix`, `docs`, `test`, `chore`, `refactor`.
- One logical change per PR. Keep unrelated refactors out.
- Write commit messages in the imperative mood ("Add CSV export", not
  "Added CSV export").
- Link the issue (`Closes #123`) and fill in the PR template, including
  screenshots for any visible UI change.
- CI must be green before review. New behavior needs a test.

## Folder boundaries

```
src/
  api/          Typed request/response models and fetch clients. Mirrors Bridle Backend's schemas; no React here.
  lib/          Pure helpers: decimal/unit math, Freighter wrapper, tx submission, address validation, copy. No React.
  context/      React context (wallet connection state).
  hooks/        React Query hooks and policy-write mutations. The only place pages get data from.
  components/   Presentational components grouped by screen (common/ is shared). No data fetching.
  pages/        Screen-level components that wire hooks to components.
  demo/         Demo-mode flag and in-memory mock backend. Used only behind DEMO_MODE.
e2e/            Playwright tests with a mocked backend and wallet.
```

Dependencies point downward: `pages -> hooks/components -> api/lib`.
`api/` and `lib/` must not import React or anything from `components/` or
`pages/`.

To add a new screen, follow [docs/ADDING_A_PAGE.md](docs/ADDING_A_PAGE.md):
it walks through routing (lazy-loaded pages), data hooks, tests and the
a11y checks using an existing page as the example.

## Money-handling rule

Every amount from Bridle Backend is an integer in the token's smallest
unit (stroops for XLM), never a display decimal.

- Convert between smallest units and display values only through
  `src/lib/decimal.ts` (backed by `decimal.js`).
- Render amounts only through `src/components/common/MoneyAmount.tsx`, so
  a token symbol is always shown.
- No float math on amounts: no `amount / 1e7`, no `parseFloat`, no
  `Number(...)` arithmetic, no bare numbers printed as money.

PRs that break this rule will be asked to change before review continues.
For owner-facing wording, follow the [UI copy guide](docs/COPY_GUIDE.md).

## Safety-critical state

Never default the emergency stop (kill switch) or any policy value when
it can't be read. If the backend can't confirm a value, the UI must say so
rather than guess. See the "Known gaps" section of the README.
