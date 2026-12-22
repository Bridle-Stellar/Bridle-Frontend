# Architecture Overview

Bridle Frontend is a React 19 + TypeScript single-page application (built with Vite, Tailwind CSS, React Router, and TanStack Query) for monitoring AI agent spend and managing Stellar/Soroban policy controls via Bridle Backend and the Freighter wallet extension.

## High-Level Data Flow

All read operations flow from Bridle Backend's REST API through `src/api/`, into TanStack Query hooks in `src/hooks/`, and down into route pages (`src/pages/`) and presentational/feature components (`src/components/`). Policy writes follow a build-sign-submit cycle: the backend builds an unsigned Soroban transaction, Freighter signs it in the browser, and the frontend submits it to Soroban RPC before refreshing cached policy state.

```mermaid
flowchart TD
    subgraph External["External Services"]
        BE["Bridle Backend REST API"]
        FR["Freighter Wallet Extension"]
        RPC["Soroban RPC"]
    end

    subgraph Demo["Demo Mode (Build-Time)"]
        MOCK["src/demo/mockBackend.ts"]
    end

    subgraph Core["Application Layers (src/)"]
        API["src/api/<br/>client.ts, policy.ts, transactions.ts, queryKeys.ts, types.ts"]
        LIB["src/lib/<br/>freighter.ts, policyTx.ts, submitTx.ts, decimal.ts, format.ts, ..."]
        CTX["src/context/<br/>WalletContext.tsx, walletState.ts"]
        HOOKS["src/hooks/<br/>usePolicy, usePolicyMutation, useTransactions, useSpendSummary, ..."]
        PAGES["src/pages/<br/>OverviewPage, TransactionsPage, PolicyPage, SettingsPage, OnboardingPage"]
        COMPS["src/components/<br/>layout/, overview/, transactions/, policy/, settings/, onboarding/, common/"]
    end

    %% Read path
    BE -->|"HTTP JSON (reads & tx build)"| API
    MOCK -.->|"Intercepts when __BRIDLE_DEMO_MODE__"| API
    API -->|"Fetchers & query keys"| HOOKS
    HOOKS -->|"TanStack Query state"| PAGES
    PAGES -->|"Props & callbacks"| COMPS

    %% Wallet state
    FR <-->|"Connect / watch account & network"| LIB
    LIB --> CTX
    CTX -->|"useWallet()"| PAGES
    CTX -->|"useWallet()"| HOOKS

    %% Policy write path
    COMPS -->|"User action"| HOOKS
    HOOKS -->|"Build unsigned XDR"| API
    HOOKS -->|"Sign & submit"| LIB
    LIB -->|"Sign XDR"| FR
    LIB -->|"Submit signed tx"| RPC
    RPC -.->|"Confirmed on-chain"| HOOKS
    HOOKS -.->|"refreshPolicyAfterWrite()"| API
```

---

## Directory Map (`src/`)

Every top-level folder in `src/` has a distinct responsibility:

| Folder | Responsibility |
| --- | --- |
| `src/api/` | HTTP client, typed endpoint wrappers, response types, and TanStack Query key factories. |
| `src/components/` | UI components organized by domain (`overview`, `transactions`, `policy`, `settings`, `onboarding`, `layout`) plus shared primitives (`common`). |
| `src/context/` | Global React context for Freighter wallet connection, active account/network, and lock/switch notices. |
| `src/demo/` | Build-time demo mode flag (`__BRIDLE_DEMO_MODE__`) and in-memory mock backend for network-free demos. |
| `src/hooks/` | Custom React hooks wrapping TanStack Query reads, derived domain views, and policy write mutations. |
| `src/lib/` | Pure utilities, Stellar/Freighter/Soroban helpers, decimal arithmetic, formatting, CSV export, and error mapping. |
| `src/pages/` | Top-level route components that compose hooks and feature components into screens. |
| `src/test/` | Shared Vitest setup, test fixtures, `fetch` mocks, and provider wrappers (`renderWithProviders`). |

### Entry Points (Root of `src/`)

- `src/main.tsx` — Mounts `<App />` inside React `StrictMode` and imports `src/index.css`.
- `src/App.tsx` — Configures `QueryClientProvider` (with retry rules via `isRetryable`), `WalletProvider`, optional `<DemoBanner />`, `BrowserRouter`, and `<AuthGate />` which guards routes behind a connected wallet.
- `src/index.css` — Tailwind CSS entry point and global styles.
- `src/vite-env.d.ts` — Vite client and compile-time constant type declarations (including `__BRIDLE_DEMO_MODE__`).

---

## Layer-by-Layer Breakdown

### 1. `src/api/` — API Client & Contracts

- `client.ts` — Thin `fetch` wrapper (`apiGet`, `apiPost`) targeting `VITE_BRIDLE_API_URL` (default `http://localhost:8000`) with optional `X-API-Key` header (`VITE_BRIDLE_API_KEY`). Normalizes failures into `ApiError` (with HTTP status, `Retry-After`, and `X-Request-ID`) and `NetworkError`. In demo builds (`__BRIDLE_DEMO_MODE__`), dynamically delegates to `src/demo/mockBackend.ts`.
- `policy.ts` — Reads current policy state (`GET /policy`, supporting `?fresh=true`) and requests unsigned Soroban transaction envelopes for policy changes (caps, per-call limits, allowlist, agents, kill switch).
- `transactions.ts` — Fetches paginated/filtered transactions, spend summaries, and time-series stats.
- `queryKeys.ts` — Centralized TanStack Query key factory (`policy`, `spendSummary`, `transactions`, `transaction`, `stats`) to keep cache invalidation consistent.
- `types.ts` — Shared TypeScript interfaces for API payloads, query parameters, and unsigned transaction envelopes.

### 2. `src/hooks/` — Data Fetching & Mutations

Hooks bridge `src/api/` and UI components using TanStack Query:

- **Read hooks**:
  - `usePolicy.ts` — `usePolicyState` (cached policy snapshot) and `refreshPolicyAfterWrite` (invalidates spend summary and forces a `?fresh=true` policy refetch after on-chain writes).
  - `useTransactions.ts` — `useTransactions` (with `keepPreviousData` for smooth pagination/filtering) and `useRecentTransactions`.
  - `useSpendSummary.ts` — Current spend summary against policy caps.
  - `useStats.ts` — Time-series spend metrics for charts.
  - `useAgentSpendToday.ts` — Per-agent daily spend aggregation.
  - `useLastRejection.ts` — Most recent rejected transaction for quick troubleshooting.
  - `useAlerts.ts` — Evaluates threshold/policy alerts from current spend and settings.
- **Write hooks**:
  - `usePolicyMutation.ts` — `useSignAndSubmitPolicyTx` runs the single-step policy mutation flow (build unsigned tx → sign with Freighter → submit to Soroban RPC → `refreshPolicyAfterWrite`).
  - `useOnboardingSetup.ts` — Sequential multi-step policy setup flow used by the onboarding wizard.

### 3. `src/context/` — Wallet State

- `WalletContext.tsx` & `walletState.ts` — Provides `WalletProvider` and `useWallet()`. Checks for an existing Freighter connection on mount, subscribes to live account/network/lock changes via `watchWallet`, and exposes `connect`, `disconnect`, `address`, `network`, `networkPassphrase`, `locked`, and `notice`.

### 4. `src/lib/` — Domain Logic & Utilities

Pure modules and browser/chain adapters kept independent of React components:

- **Stellar & Transactions**: `freighter.ts` (Freighter API wrapper), `policyTx.ts` (orchestrates build/sign/submit), `submitTx.ts` (Soroban RPC submission and polling), `network.ts`, `stellarAddress.ts`, `tokens.ts`, `x402.ts`.
- **Math & Formatting**: `decimal.ts` (`decimal.js` wrappers for exact token arithmetic), `format.ts` (addresses, dates, currency), `csv.ts` & `download.ts` (CSV export).
- **Diagnostics & Alerts**: `alerts.ts`, `agentSpend.ts`, `rejectionReasons.ts`, `blockedFix.ts` (maps rejection reasons to fix shortcuts), `userMessage.ts` (human-readable error messages and `isRetryable`).

### 5. `src/pages/` — Route Screens

Rendered inside `AppShell` once `AuthGate` confirms a connected wallet:

- `OverviewPage.tsx` (`/`) — Dashboard summary: kill-switch banner, spend progress, per-agent spend, last rejection, and recent activity.
- `TransactionsPage.tsx` (`/transactions`) — Filterable transaction table, spend-over-time chart, and CSV export.
- `PolicyPage.tsx` (`/policy`) — Policy controls for daily cap, per-call limit, allowlist, authorized agents, and kill switch.
- `SettingsPage.tsx` (`/settings`) — Alert thresholds and wallet/session settings.
- `OnboardingPage.tsx` (`/onboarding`) — Guided multi-step initial policy setup.

### 6. `src/components/` — Component Map

- `layout/` — `AppShell` (navigation chrome), `NetworkChip`, `AlertBanners`, `WalletNotices`, `DemoBanner`.
- `overview/` — `KillSwitchBanner`, `SpendProgressCard`, `AgentSpendCard`, `LastRejectionCard`, `RecentActivityList`.
- `transactions/` — `TransactionFilters`, `TransactionTable`, `SpendOverTimeChart`, `ExportCsvButton`.
- `policy/` — `AmountLimitCard`, `AllowlistManager`, `AgentManager`, `KillSwitchToggle`, `PolicyUnavailableNotice`.
- `settings/` — `AlertSettingsCard`.
- `onboarding/` — `ConnectWallet`, `OnboardingWizard`.
- `common/` — Reusable UI primitives: `Card`, `ConfirmDialog`, `DiffRow`, `ErrorState`, `FixShortcutLink`, `LoadingState`, `MoneyAmount`, `SpendProgressBar`, `StatusPill`, `UnverifiedDecimalsBadge`, `X402Badge`.

### 7. `src/demo/` — Build-Time Demo Mode

- `demoMode.ts` — Exports `DEMO_MODE` (backed by compile-time `__BRIDLE_DEMO_MODE__`) and `DEMO_WALLET`. Because the bundler evaluates `__BRIDLE_DEMO_MODE__` statically, demo mock code is tree-shaken out of production builds.
- `mockBackend.ts` — In-memory mock implementation of Bridle Backend endpoints so the public demo works without a live server or Freighter extension.

### 8. `src/test/` — Test Infrastructure

- `setup.ts` — Vitest + `@testing-library/jest-dom` setup.
- `renderWithProviders.tsx` — Wraps components under test with `QueryClientProvider`, `MemoryRouter`, and mock wallet state.
- `mockFetch.ts` & `fixtures.ts` — Reusable `fetch` stubs and domain test data.
