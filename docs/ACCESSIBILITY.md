# Accessibility guide for contributors

Bridle is where an owner reviews agent spending and signs policy changes, so
an inaccessible screen is not a cosmetic bug: it can lock someone out of
stopping their own agent. Every screen must stay at **0 serious or critical
axe violations in both colour schemes**, and the confirm dialog that guards
every signature must stay fully keyboard-operable. This guide is the
practical checklist; [CONTRIBUTING.md](../CONTRIBUTING.md) has the full check
list a PR must pass.

## Run the accessibility checks locally

Requires Node.js 22.12 or newer (see CONTRIBUTING.md).

```bash
npm ci
npx playwright install chromium   # first time only
npm run test:e2e -- e2e/demo-a11y.spec.ts e2e/demo-keyboard.spec.ts
```

That runs, against the production demo build (mocked backend and wallet, no
real funds or Freighter needed):

- `e2e/demo-a11y.spec.ts` — axe-core with the WCAG 2.0, 2.1 and 2.2 A/AA
  rule tags, in light **and** dark mode (contrast differs between them). It
  fails on any serious or critical violation; minor and moderate findings
  are logged and attached to the test report. To record counts without
  failing — for example the before/after numbers in a PR description — run:

  ```bash
  A11Y_REPORT_ONLY=1 npm run test:e2e -- e2e/demo-a11y.spec.ts
  ```

- `e2e/demo-keyboard.spec.ts` — drives the confirm dialog with the keyboard
  only: Tab reaches the opener, Enter opens the dialog with focus on
  Cancel, Tab/Shift+Tab cycle inside it, Escape closes without signing, and
  focus returns to the opener. It also asserts a visible focus ring
  (outline style set, at least 2px) on buttons and text inputs.

Before opening a PR, also run the rest of the standard checks — a docs-only
change still has to keep them green:

```bash
npm run lint
npm run typecheck
npm run test:coverage
npm run build
```

## Pages and states covered by the axe scan

`e2e/demo-a11y.spec.ts` walks the demo build and scans each of these, in
both colour schemes:

| Scan label | Screen or state |
| --- | --- |
| `connect` | Connect screen ("Open demo dashboard") |
| `overview` | Overview: today's spending and recent activity |
| `transactions` | Transactions table |
| `policy` | Policy screen |
| `policy-confirm-dialog` | Confirm dialog for a daily-cap change |
| `kill-switch-dialog` | Confirm dialog for "Stop all spending" |
| `overview-emergency-stop` | Overview with the emergency stop on |
| `settings` | Settings |
| `alerts` | Settings with both in-app alerts showing |
| `onboarding` | Onboarding ("Set up your agent's spending policy") |

If you add a screen, dialog, or a state that changes what is rendered (a new
banner, an error state, a filled form), add a scan for it in the same PR —
an unscanned state is an unchecked state. Note that a full page load resets
the demo session, so reconnect through the demo dashboard button the way the
existing spec does for `onboarding`.

## Keyboard and shortcut handling

There are **no global keyboard shortcuts** in Bridle, and that is
deliberate: single-key shortcuts conflict with screen-reader and browser
keys, and nothing here should be triggerable by a stray keypress — least of
all a signature. Do not add `accesskey`, global `keydown` listeners, or
single-character shortcuts. If a future feature genuinely needs a shortcut,
it must be modifier-based, must not fire while typing in an input, select,
or textarea, must be documented here, and must never confirm a signature.

The keyboard contract that does exist is the confirm dialog
(`src/components/common/ConfirmDialog.tsx`), covered by
`e2e/demo-keyboard.spec.ts`:

- Focus starts on **Cancel**, the safe choice — never on the signing action.
- `Tab` and `Shift+Tab` cycle inside the dialog only (focus trap).
- `Escape` cancels without signing (unless a signature is already in
  flight, when it is ignored).
- Closing returns focus to the element that opened the dialog.
- `Enter`/`Space` activate the focused button, as native buttons do — use
  real `<button>` and `<a>` elements so this comes for free.

Every interactive element gets the visible `:focus-visible` ring defined in
`src/index.css` (2px outline plus offset). Never remove it with
`outline-none` or an equivalent; if a design needs a different ring, change
the shared rule, not one component.

## Checklist for UI changes

- **Names and labels.** Every button, link, input, and select has an
  accessible name that says what it does ("Stop all spending", not "Stop").
  Icon-only controls need an `aria-label`. Prefer a visible `<label>` for
  form fields; `aria-label` is for when a visible label doesn't fit.
- **Semantics first.** Headings in order, one `<h1>` per screen, lists as
  lists, data as `<table>` with header cells. Reach for ARIA only when no
  native element fits — a `div` with `onClick` is not a button.
- **Colour is never the only signal.** Status colours mean one thing
  everywhere (healthy green, warning amber, blocked red) and always come
  with text: pills carry a label, the spend bar has an accessible name and
  a spoken percentage. The red "danger" tone is reserved for the emergency
  stop.
- **Contrast in both schemes.** Every text/background pairing meets WCAG AA
  in light and dark mode. Use the design tokens in `src/index.css`; text on
  a filled button or pill uses the `on-*` tokens, never hardcoded white.
  Check both schemes — the axe scan does, so a dark-mode-only failure will
  still block your PR.
- **Announce changes.** Errors use `role="alert"`, non-urgent status updates
  `role="status"` (see `AlertBanners`, `WalletNotices`, the export button).
  Don't move focus to announce something unless the user must act on it,
  as in the confirm dialog.
- **Errors in plain language.** Every error shown in the UI goes through
  `describeError` (`src/lib/userMessage.ts`); never render `err.message`.
  Tie field errors to their input so they are read out in context.
- **Amounts stay readable.** Render amounts only through `MoneyAmount` so a
  token symbol is always present for screen readers too (see the
  money-handling rule in CONTRIBUTING.md).
- **Zoom and target size.** Layouts must survive 200% zoom without clipped
  or overlapping text, and touch targets should stay at least 24×24px
  (WCAG 2.2 AA) — 44px where the layout allows.
- **Motion.** Respect `prefers-reduced-motion` for any animation you add;
  nothing may flash more than three times per second.

## Common axe findings and fixes

| Finding | Usual cause here | Fix |
| --- | --- | --- |
| `color-contrast` | New colour pairing, or hardcoded white text on a filled button | Use the tokens in `src/index.css` (`on-*` on filled surfaces); verify light and dark |
| `button-name` / `link-name` | Icon-only control with no text | Add visible text or an `aria-label` that names the action |
| `label` | Input with only a placeholder | Add a `<label>` (or `aria-label` where a visible label doesn't fit) |
| `aria-required-attr` / `aria-valid-attr-value` | Hand-rolled widget missing its ARIA state | Prefer the native element; if ARIA is unavoidable, implement the full pattern |
| `heading-order` | Heading level chosen for its size | Pick the level for structure, style it with classes |
| `landmark-one-main` / `region` | Content rendered outside the app shell landmarks | Render inside the page structure in `AppShell` |
| `target-size` | Small icon button or dense table action | Grow the hit area (padding counts) to at least 24×24px |
| `focus-order-semantics` / tabindex findings | Positive `tabindex`, or focusable non-interactive element | Remove positive `tabindex`; make it a real button/link or not focusable |

When the scan fails, the test output lists each rule with its impact, the
number of nodes, and example targets, and the full axe JSON is attached to
the test report (`axe-<label>`). Fix the cause, not the test: never weaken
the tags, the blocking impacts, or a scan to get CI green.
