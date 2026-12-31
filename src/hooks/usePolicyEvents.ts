import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { listPolicyEvents } from '../api/policy'
import { queryKeys } from '../api/queryKeys'
import type { PolicyEventListParams } from '../api/types'

export function usePolicyEvents(params: PolicyEventListParams = {}) {
  return useQuery({
    queryKey: queryKeys.policyEvents(params),
    queryFn: () => listPolicyEvents(params),
    placeholderData: keepPreviousData,
  })
}
