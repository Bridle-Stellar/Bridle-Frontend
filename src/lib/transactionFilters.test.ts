import { describe, expect, it } from 'vitest'
import { filtersToSearchParams, parseTransactionFilters } from './transactionFilters'

describe('parseTransactionFilters', () => {
  it('parses valid params', () => {
    const p = new URLSearchParams('status=approved&offset=20')
    expect(parseTransactionFilters(p)).toEqual({
      filters: { status: 'approved' },
      offset: 20,
    })
  })

  it('drops invalid status', () => {
    expect(parseTransactionFilters(new URLSearchParams('status=banana')).filters).toEqual({})
  })

  it('drops invalid destination', () => {
    expect(parseTransactionFilters(new URLSearchParams('destination=notastellaraddress')).filters).toEqual({})
  })

  it('drops invalid dates', () => {
    expect(parseTransactionFilters(new URLSearchParams('start_date=nope')).filters).toEqual({})
  })

  it('drops invalid offset', () => {
    expect(parseTransactionFilters(new URLSearchParams('offset=-5')).offset).toBe(0)
    expect(parseTransactionFilters(new URLSearchParams('offset=abc')).offset).toBe(0)
  })

  it('accepts x402=1', () => {
    expect(parseTransactionFilters(new URLSearchParams('x402=1')).filters.x402).toBe(true)
    expect(parseTransactionFilters(new URLSearchParams('x402=banana')).filters.x402).toBeUndefined()
  })
})

describe('filtersToSearchParams', () => {
  it('omits empty values', () => {
    expect(filtersToSearchParams({}, 0).toString()).toBe('')
  })

  it('round-trips', () => {
    const params = filtersToSearchParams({ status: 'approved', x402: true }, 40)
    expect(parseTransactionFilters(params)).toEqual({
      filters: { status: 'approved', x402: true },
      offset: 40,
    })
  })
})