import type { PaymentStatus } from '../api/types'
import type { FilterState } from '../components/transactions/TransactionFilters'
import { looksLikeStellarAddress } from './stellarAddress'

export interface ParsedFilters {
  filters: FilterState
  offset: number
}

export function parseTransactionFilters(searchParams: URLSearchParams): ParsedFilters {
  const status = searchParams.get('status')
  const destination = searchParams.get('destination')
  const start = searchParams.get('start_date')
  const end = searchParams.get('end_date')
  const offsetRaw = searchParams.get('offset')
  const x402 = searchParams.get('x402')

  const filters: FilterState = {}

  if (status === 'approved' || status === 'rejected') {
    filters.status = status as PaymentStatus
  }
  if (destination && looksLikeStellarAddress(destination)) {
    filters.destination = destination
  }
  if (start && !Number.isNaN(Date.parse(start))) {
    filters.start_date = start
  }
  if (end && !Number.isNaN(Date.parse(end))) {
    filters.end_date = end
  }
  if (x402 === '1') {
    filters.x402 = true
  }

  const parsedOffset = Number(offsetRaw ?? '0')
  const offset = Number.isInteger(parsedOffset) && parsedOffset >= 0 ? parsedOffset : 0

  return { filters, offset }
}

export function filtersToSearchParams(filters: FilterState, offset: number): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.status) params.set('status', filters.status)
  if (filters.destination) params.set('destination', filters.destination)
  if (filters.start_date) params.set('start_date', filters.start_date)
  if (filters.end_date) params.set('end_date', filters.end_date)
  if (filters.x402) params.set('x402', '1')
  if (offset > 0) params.set('offset', String(offset))
  return params
}