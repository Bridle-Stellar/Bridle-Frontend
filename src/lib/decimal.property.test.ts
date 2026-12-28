import * as fc from 'fast-check'
import { describe, it } from 'vitest'
import { isValidAmountInput, toDisplayAmount, toSmallestUnit } from './decimal'

const PROPERTY_SEED = 62_202_623
const MIN_ABOVE_SAFE_INTEGER = (1n << 53n) + 1n
const MAX_STELLAR_INT64 = (1n << 63n) - 1n
const NATIVE_TOKEN = 'native'

const malformedOrOverPrecisionAmount = fc.oneof(
  fc.array(fc.constantFrom('x', '/', ' '), { minLength: 1, maxLength: 12 }).map((characters) => characters.join('')),
  fc.integer({ min: 1, max: 9 }).map((lastDigit) => `1.0000000${lastDigit}`),
)

describe('decimal conversion properties', () => {
  it('round-trips generated int64 stroop amounts above 2^53 exactly', () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: MIN_ABOVE_SAFE_INTEGER, max: MAX_STELLAR_INT64 }),
        (stroops) => {
          const rawAmount = stroops.toString()
          const displayAmount = toDisplayAmount(rawAmount, NATIVE_TOKEN)
          return toSmallestUnit(displayAmount, NATIVE_TOKEN) === rawAmount
        },
      ),
      { seed: PROPERTY_SEED, numRuns: 250 },
    )
  })

  it('rejects generated malformed and over-precision amounts', () => {
    fc.assert(
      fc.property(malformedOrOverPrecisionAmount, (amount) => {
        let conversionRejected = false
        try {
          toSmallestUnit(amount, NATIVE_TOKEN)
        } catch {
          conversionRejected = true
        }
        return conversionRejected && !isValidAmountInput(amount, NATIVE_TOKEN)
      }),
      { seed: PROPERTY_SEED, numRuns: 200 },
    )
  })

  it('rejects generated non-positive values as user amounts', () => {
    const nonPositiveAmount = fc.oneof(
      fc.constant('0'),
      fc.bigInt({ min: 1n, max: MAX_STELLAR_INT64 }).map((amount) => `-${amount.toString()}`),
    )

    fc.assert(
      fc.property(nonPositiveAmount, (amount) => !isValidAmountInput(amount, NATIVE_TOKEN)),
      { seed: PROPERTY_SEED, numRuns: 200 },
    )
  })
})
