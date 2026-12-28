/**
 * All chain amounts arrive as integers in a token's smallest unit (see the
 * UNIT CONVENTION note in src/api/types.ts). This module is the only place
 * that converts between that and a human-typed/displayed decimal string —
 * never do `amount / 1e7` or similar inline; Decimal keeps the conversion
 * exact instead of subject to binary floating-point rounding.
 *
 * Tokens whose decimals are not verified (see src/lib/tokens.ts) are never
 * scaled: display falls back to raw integer units, and anything that would
 * turn a typed amount into a chain amount throws UnknownTokenDecimalsError.
 */
import Decimal from 'decimal.js'
import { formatDecimal } from './format'
import { decimalsFor, symbolFor } from './tokens'

/** Thrown when an amount conversion needs a token's decimals and they haven't been verified. */
export class UnknownTokenDecimalsError extends Error {
  token: string

  constructor(token: string) {
    super(`The decimals for token ${symbolFor(token)} are not verified, so amounts in it can't be converted safely.`)
    this.name = 'UnknownTokenDecimalsError'
    this.token = token
  }
}

function trimTrailingZeros(fixed: string): string {
  if (!fixed.includes('.')) return fixed
  return fixed.replace(/0+$/, '').replace(/\.$/, '')
}

function requireDecimals(token: string): number {
  const decimals = decimalsFor(token)
  if (decimals === null) throw new UnknownTokenDecimalsError(token)
  return decimals
}

/** Smallest-unit amount as an exact integer string ("raw units"). Used for unknown tokens and CSV-style output. */
export function toRawUnits(smallestUnit: number | string): string {
  return new Decimal(smallestUnit).toFixed(0)
}

/**
 * Smallest-unit amount (number or decimal string) -> human decimal string, e.g. "12.5".
 * For a token with unverified decimals this returns the raw integer units unchanged —
 * callers that render it must also show that it's unscaled (see formatMoney / MoneyAmount).
 */
export function toDisplayAmount(smallestUnit: number | string, token: string): string {
  const decimals = decimalsFor(token)
  if (decimals === null) return toRawUnits(smallestUnit)
  const fixed = new Decimal(smallestUnit).div(new Decimal(10).pow(decimals)).toFixed(decimals)
  return trimTrailingZeros(fixed) || '0'
}

/** Human decimal string (e.g. "12.5") -> smallest-unit integer string, ready for a request body. Throws for unverified tokens. */
export function toSmallestUnit(displayAmount: string, token: string): string {
  const decimals = requireDecimals(token)
  const value = new Decimal(displayAmount)
  const scaled = value.mul(new Decimal(10).pow(decimals))
  if (!scaled.isInteger()) {
    throw new Error(
      decimals === 0
        ? `${symbolFor(token)} only supports whole amounts.`
        : `Amount has more precision than ${symbolFor(token)} supports (${decimals} decimal places).`,
    )
  }
  return scaled.toFixed(0)
}

/**
 * Format a smallest-unit amount with its token for display, e.g. "1,250.5 XLM"
 * (using locale-aware grouping via `Intl` without float conversion). Never render a bare number.
 * Unverified tokens render as raw units, e.g. "125000 raw units of CABC…WXYZ", so the scale is never implied.
 */
export function formatMoney(smallestUnit: number | string, token: string, locale?: Intl.LocalesArgument): string {
  if (decimalsFor(token) === null) return `${toRawUnits(smallestUnit)} raw units of ${symbolFor(token)}`
  return `${formatDecimal(toDisplayAmount(smallestUnit, token), locale)} ${symbolFor(token)}`
}

/** Validate a user-typed amount string: a positive, finite decimal that fits the token's precision. Always false for unverified tokens. */
export function isValidAmountInput(displayAmount: string, token: string): boolean {
  if (decimalsFor(token) === null) return false
  if (displayAmount.trim() === '') return false
  let value: Decimal
  try {
    value = new Decimal(displayAmount)
  } catch {
    return false
  }
  if (!value.isFinite() || value.isNaN() || value.lessThanOrEqualTo(0)) return false
  try {
    toSmallestUnit(displayAmount, token)
  } catch {
    return false
  }
  return true
}

/** Exact comparison of two user-typed decimal strings (a <= b). Never compare money with Number(). */
export function isAmountAtMost(a: string, b: string): boolean {
  return new Decimal(a).lessThanOrEqualTo(new Decimal(b))
}

/**
 * Sum an array of smallest-unit amounts exactly using Decimal.
 * Returns the total as a decimal string in smallest units.
 * Accepts the same number-or-string inputs that the rest of this module uses.
 */
export function sumAmounts(amounts: Array<number | string>): string {
  return amounts.reduce<Decimal>((acc, v) => acc.plus(new Decimal(v)), new Decimal(0)).toFixed(0)
}

/** 0-1 fraction spent, clamped, for progress bars. Returns 0 when cap is 0 (nothing configured yet). */
export function spentFraction(spent: number | string, cap: number | string): number {
  const capDecimal = new Decimal(cap)
  if (capDecimal.lessThanOrEqualTo(0)) return 0
  const fraction = new Decimal(spent).div(capDecimal)
  return Decimal.min(Decimal.max(fraction, 0), 1).toNumber()
}
