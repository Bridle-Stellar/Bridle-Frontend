import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { UnsignedTransactionEnvelope } from '../api/types'
import { useWallet } from '../context/walletState'
import { signAndSubmitPolicyTx } from '../lib/policyTx'
import { refreshPolicyAfterWrite } from './usePolicy'
import { useToast } from '../components/common/ToastProvider'

/**
 * Every policy form shares the same flow: ask Bridle Backend to build an
 * unsigned transaction for the intended change, have Freighter sign it,
 * submit it to the network, then refresh whatever cached data depends on
 * policy state. This hook is that flow for a single change — see
 * src/hooks/useOnboardingSetup.ts for the sequential, multi-step version
 * used during first-time setup.
 */
export function useSignAndSubmitPolicyTx() {
  const { address, networkPassphrase } = useWallet()
  const queryClient = useQueryClient()
  const { notify } = useToast()

  return useMutation({
    mutationFn: async (build: () => Promise<UnsignedTransactionEnvelope>) => {
      if (!address || !networkPassphrase) {
        throw new Error('Connect your wallet before changing policy.')
      }
      return signAndSubmitPolicyTx(build, { address, networkPassphrase })
    },
    // Awaited, so the confirm step closes once the new value is on screen.
    onSuccess: async () => {
      await refreshPolicyAfterWrite(queryClient)
      notify('Policy updated successfully.', 'success')
    },
    onError: (error) => {
      notify(error instanceof Error ? error.message : 'Policy update failed.', 'error')
    },
  })
}
