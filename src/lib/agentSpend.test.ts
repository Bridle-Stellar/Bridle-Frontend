import { describe, expect, it } from 'vitest'
import { AGENT, tx } from '../test/fixtures'
import { spendByAgent, startOfUtcDayIso } from './agentSpend'

const OTHER = 'GCXYNOH5B62Y4LBWCMWZKFJN62NGAIUHMEQTSOKVBR6OTU3GFL7SHJJ7'
const IDLE = 'GA3TOQO3RYBVTUAV2HRPSSMAZTCDUUWPNDTPSLI5N3BPE5PTNXKS4WSO'

describe('spendByAgent', () => {
  it('sums approved spend per agent, biggest first, with idle agents at zero and unattributed spend last', () => {
    const rows = spendByAgent(
      [
        tx({ agent: AGENT, amount: 100 }),
        tx({ agent: OTHER, amount: 250 }),
        tx({ agent: AGENT, amount: 200 }),
        tx({ agent: null, amount: 7 }),
        tx({ agent: AGENT, amount: 999, status: 'rejected', rejection_reason: 'daily_cap_exceeded' }),
      ],
      [AGENT, OTHER, IDLE],
    )
    expect(rows).toEqual([
      { agent: AGENT, total: '300', paymentCount: 2 },
      { agent: OTHER, total: '250', paymentCount: 1 },
      { agent: IDLE, total: '0', paymentCount: 0 },
      { agent: null, total: '7', paymentCount: 1 },
    ])
  })

  it('still counts spend from an agent that is no longer registered', () => {
    expect(spendByAgent([tx({ agent: OTHER, amount: 5 })], [AGENT])).toEqual([
      { agent: OTHER, total: '5', paymentCount: 1 },
      { agent: AGENT, total: '0', paymentCount: 0 },
    ])
  })

  it('adds without float error', () => {
    const rows = spendByAgent([tx({ amount: 9007199254740991 }), tx({ amount: 2 })], [AGENT])
    expect(rows[0].total).toBe('9007199254740993')
  })
})

describe('startOfUtcDayIso', () => {
  it('is midnight UTC whatever the local time', () => {
    expect(startOfUtcDayIso(new Date('2026-12-05T23:59:59.999Z'))).toBe('2026-12-05T00:00:00.000Z')
    expect(startOfUtcDayIso(new Date('2026-12-05T00:00:00.000Z'))).toBe('2026-12-05T00:00:00.000Z')
  })
})
