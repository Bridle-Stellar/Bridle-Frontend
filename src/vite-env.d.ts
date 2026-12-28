/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BRIDLE_API_URL: string
  readonly VITE_SOROBAN_RPC_URL: string
  readonly VITE_STELLAR_NETWORK_PASSPHRASE: string
  /** Optional. Bridle Backend v0.2+ API key, sent as X-API-Key. Visible to anyone who loads the dashboard. */
  readonly VITE_BRIDLE_API_KEY?: string
  /** Optional JSON map of SEP-41 token contract ID -> verified decimals. See src/lib/tokens.ts. */
  readonly VITE_TOKEN_DECIMALS?: string
  /**
   * The Bridle Contract this dashboard signs for. Every unsigned transaction
   * from the backend is checked against it before Freighter signs (issue #114);
   * unset means policy changes are refused rather than signed unchecked.
   * See src/lib/policyContract.ts.
   */
  readonly VITE_BRIDLE_CONTRACT_ID?: string
  /** "true" only in the public demo build — see src/demo/demoMode.ts. */
  readonly VITE_DEMO_MODE?: string
}

/** Set from VITE_DEMO_MODE at build time by vite.config.ts — use DEMO_MODE from src/demo/demoMode.ts instead. */
declare const __BRIDLE_DEMO_MODE__: boolean

interface ImportMeta {
  readonly env: ImportMetaEnv
}
