import { describe, expect, it } from 'vitest'
import type { BackendRejectionReason, ContractRejectionReason } from '../api/types'
import { describeRejection, getRejectionDescription } from './rejectionReasons'

// Kept in sync with Bridle Backend's app/models.py:RejectionReason.
const ALL_BACKEND_REASONS: BackendRejectionReason[] = [
  'destination_not_allowlisted',
  'per_call_max_exceeded',
  'daily_cap_exceeded',
  'kill_switch_active',
  'chain_authorization_denied',
  'upstream_error',
]

const ALL_CONTRACT_REASONS: ContractRejectionReason[] = [
  'kill_switch_active',
  'unknown_agent',
  'invalid_amount',
  'wrong_token',
  'destination_not_allowed',
  'exceeds_per_call_max',
  'exceeds_daily_cap',
]

describe('describeRejection', () => {
  it('has a distinct, non-jargon sentence for every known backend rejection reason', () => {
    const sentences = new Set<string>()
    for (const reason of ALL_BACKEND_REASONS) {
      const sentence = describeRejection(reason)
      expect(sentence).toBeTruthy()
      expect(sentence.toLowerCase()).not.toContain('sep-41')
      expect(sentence.toLowerCase()).not.toContain('auth entry')
      sentences.add(sentence)
    }
    expect(sentences.size).toBe(ALL_BACKEND_REASONS.length)
  })

  it('falls back to a safe sentence for a code this frontend does not recognize', () => {
    const sentence = describeRejection('some_future_reason_code')
    expect(sentence).toBeTruthy()
    expect(sentence.length).toBeGreaterThan(0)
    expect(sentence).toContain("doesn't recognize yet")
  })

  it('falls back gracefully for null/undefined', () => {
    expect(describeRejection(null)).toBeTruthy()
    expect(describeRejection(undefined)).toBeTruthy()
  })
})

describe('getRejectionDescription', () => {
  it('provides a title, help, and valid policy link for all contract decline variants', () => {
    const titles = new Set<string>()
    const helpText = new Set<string>()
    for (const reason of ALL_CONTRACT_REASONS) {
      const description = getRejectionDescription(reason)
      expect(description.title).toBeTruthy()
      expect(description.help).toBeTruthy()
      expect(description.linkTo).toBe('/policy')
      titles.add(description.title)
      helpText.add(description.help)
    }
    expect(titles.size).toBe(ALL_CONTRACT_REASONS.length)
    expect(helpText.size).toBe(ALL_CONTRACT_REASONS.length)
  })

  it('uses a neutral fallback without a misleading policy link for unknown reasons', () => {
    const description = getRejectionDescription('some_future_reason_code')
    expect(description.title).toBe('Payment blocked')
    expect(description.help).toContain("doesn't recognize yet")
    expect(description.linkTo).toBeUndefined()
  })
})
