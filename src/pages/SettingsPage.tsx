import { useId } from 'react'
import { buildAddAgentTx, buildRemoveAgentTx } from '../api/policy'
import { Card } from '../components/common/Card'
import { ErrorState } from '../components/common/ErrorState'
import { LoadingState } from '../components/common/LoadingState'
import { AlertSettingsCard } from '../components/settings/AlertSettingsCard'
import { AgentManager } from '../components/policy/AgentManager'
import { PolicyUnavailableNotice } from '../components/policy/PolicyUnavailableNotice'
import { useWallet } from '../context/walletState'
import { IDLE_TIMEOUT_OPTIONS } from '../lib/idleTimeout'
import { EXPECTED_NETWORK_NAME, isExpectedNetwork, networkName } from '../lib/network'
import { usePolicyState } from '../hooks/usePolicy'
import { useSignAndSubmitPolicyTx } from '../hooks/usePolicyMutation'
import { describeError } from '../lib/userMessage'

export function SettingsPage() {
  const policy = usePolicyState()
  const { address, networkPassphrase, disconnect, idleTimeoutMinutes, setIdleTimeoutMinutes } = useWallet()
  const mutation = useSignAndSubmitPolicyTx()
  const idleSelectId = useId()

  const idleOptions: number[] = [...IDLE_TIMEOUT_OPTIONS]
  if (idleTimeoutMinutes !== null && !idleOptions.includes(idleTimeoutMinutes)) {
    idleOptions.push(idleTimeoutMinutes)
    idleOptions.sort((a, b) => a - b)
  }

  const errorMessage = mutation.isError ? describeError(mutation.error) : null

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-ink">Settings</h1>

      <Card title="Session">
        <div className="flex items-center justify-between gap-3 text-sm">
          <div className="min-w-0">
            <p className="text-ink-muted">Connected wallet</p>
            <p className="truncate font-mono text-ink">{address}</p>
          </div>
          <button type="button" onClick={disconnect} className="shrink-0 rounded-md px-3 py-1.5 text-sm font-medium text-ink-muted hover:bg-paper-muted">
            Disconnect
          </button>
        </div>
        <p className="mt-3 text-xs text-ink-muted">
          This dashboard signs on <strong className="text-ink">{EXPECTED_NETWORK_NAME}</strong>. Freighter is on{' '}
          <strong className="text-ink">{networkName(networkPassphrase)}</strong>
          {isExpectedNetwork(networkPassphrase) ? '.' : ', so signing is blocked. Switch networks in the Freighter extension.'}
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Disconnecting only clears this app's session. To fully revoke Bridle's access, remove this site from Freighter's own connected-sites list.
        </p>
        <div className="mt-4 border-t border-border pt-3">
          <label htmlFor={idleSelectId} className="block text-sm text-ink-muted">
            Auto-disconnect after inactivity
          </label>
          <select
            id={idleSelectId}
            value={idleTimeoutMinutes === null ? 'off' : String(idleTimeoutMinutes)}
            onChange={(event) => setIdleTimeoutMinutes(event.target.value === 'off' ? null : Number(event.target.value))}
            className="mt-1 rounded-md border border-border bg-paper px-3 py-2 text-sm text-ink"
          >
            {idleOptions.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} minutes
              </option>
            ))}
            <option value="off">Never (off)</option>
          </select>
          <p className="mt-1 text-xs text-ink-muted">
            Clears the wallet state in this tab after being idle, with a warning beforehand. Saved in this browser only.
          </p>
        </div>
      </Card>

      <AlertSettingsCard />

      {policy.isLoading ? (
        <LoadingState label="Loading agents…" />
      ) : policy.isError ? (
        <ErrorState message={describeError(policy.error)} onRetry={() => policy.refetch()} />
      ) : policy.data && !policy.data.available ? (
        <PolicyUnavailableNotice />
      ) : policy.data && address ? (
        <AgentManager
          agents={policy.data.data.agents}
          saving={mutation.isPending}
          error={errorMessage}
          onAdd={async (agent) => {
            await mutation.mutateAsync(() => buildAddAgentTx({ agent, owner_public_key: address }))
          }}
          onRemove={async (agent) => {
            await mutation.mutateAsync(() => buildRemoveAgentTx({ agent, owner_public_key: address }))
          }}
        />
      ) : null}
    </div>
  )
}
