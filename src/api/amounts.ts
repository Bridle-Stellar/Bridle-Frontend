/** Money amount parsing. Accepts exact decimal strings; falls back to JSON numbers with a warning. */
const INTEGER = /^-?\d+$/

export class MalformedAmountError extends Error {
  constructor(field: string) {
    super(`API returned an unusable ${field}`)
    this.name = 'MalformedAmountError'
  }
}

export function normalizeMoneyAmount(value: unknown, field: string): string {
  if (typeof value === 'string') {
    if (!INTEGER.test(value)) throw new MalformedAmountError(field)
    return value
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || !Number.isInteger(value)) throw new MalformedAmountError(field)
    console.warn(`[bridle] ${field} arrived as a JSON number; use a decimal string for exact amounts.`)
    // Fallback only: JS numbers above 2^53 are already imprecise.
    return Object.is(value, -0) ? '0' : value.toLocaleString('fullwide', { useGrouping: false })
  }
  throw new MalformedAmountError(field)
}

/** Quote integer-valued money fields in raw JSON text so JSON.parse doesn't lose precision. */
export function quoteIntegerFields(text: string, fields: readonly string[]): string {
  let out = text
  for (const field of fields) {
    const pattern = new RegExp(`"(${field})"(\\s*):(\\s*)(-?\\d+)(?=\\s*[,}\\]])`, 'g')
    out = out.replace(pattern, '"$1"$2:$3"$4"')
  }
  return out
}
