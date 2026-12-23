import type { PolicyState, SpendSummary, TransactionOut } from '../api/types'

export const AGENT = 'GBIKNGCKV37DYFTXGEPCNWEKBYH5ZWYA5K2WB62BJGR4M5YKSENNPUIX'
export const DEST_A = 'GA3TOQO3RYBVTUAV2HRPSSMAZTCDUUWPNDTPSLI5N3BPE5PTNXKS4WSO'
export const DEST_B = 'GCXYNOH5B62Y4LBWCMWZKFJN62NGAIUHMEQTSOKVBR6OTU3GFL7SHJJ7'

export function tx(overrides: Partial<TransactionOut> = {}): TransactionOut {
  return {
    id: 'tx-1',
    agent: AGENT,
    destination: DEST_A,
    token: 'native',
    amount: 125_000_000,
    status: 'approved',
    rejection_reason: null,
    detail: null,
    payment_tx_hash: null,
    contract_tx_hash: null,
    source: 'relay',
    created_at: '2026-12-01T10:00:00.000Z',
    resource_url: null,
    ...overrides,
  }
}

export function summary(overrides: Partial<SpendSummary> = {}): SpendSummary {
  return {
    period_start: '2026-12-01T00:00:00.000Z',
    period_end: '2026-12-02T00:00:00.000Z',
    token: 'native',
    total_spent: 550_000_000,
    cap: 1_000_000_000,
    remaining: 450_000_000,
    ...overrides,
  }
}

export function policy(overrides: Partial<PolicyState> = {}): PolicyState {
  return {
    owner: 'GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ',
    agents: [AGENT],
    token: 'native',
    daily_cap: '1000000000',
    per_call_max: '250000000',
    spent_today: '550000000',
    remaining_today: '450000000',
    kill_switch_active: false,
    allowlist: [{ destination: DEST_A, category: 'api' }],
    ...overrides,
  }
}
