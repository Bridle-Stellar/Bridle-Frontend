import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { SpendSummary } from '../api/types'
import {
  agentSpendDismissalKey,
  agentSpendThresholdReached,
  DEFAULT_SPEND_THRESHOLD,
  dismissSpendAlert,
  isSpendAlertDismissed,
  percentOfCap,
  readLastKillSwitch,
  readPerAgentThresholds,
  readSpendThreshold,
  spendDismissalKey,
  spendThresholdReached,
  subscribeToAlertSettings,
  writeLastKillSwitch,
  type PerAgentThresholds,
} from '../lib/alerts'
import { policyPollingInterval } from '../lib/polling'
import { usePolicyState } from './usePolicy'
import { usePollingInterval } from './usePollingInterval'
import { useSpendSummary } from './useSpendSummary'

/** Today's spend per agent, as GET /transactions/summary sends it on backends that have it. */
interface AgentSpendRow {
  agent: string | null
  total_spent: number | string
}

export function useSpendThreshold() {
  return useSyncExternalStore(subscribeToAlertSettings, () => readSpendThreshold(), () => DEFAULT_SPEND_THRESHOLD)
}

export function usePerAgentThresholds() {
  // The snapshot must be a string: a new object on every read makes React re-render without end.
  const saved = useSyncExternalStore(subscribeToAlertSettings, () => JSON.stringify(readPerAgentThresholds()), () => '{}')
  return useMemo(() => JSON.parse(saved) as PerAgentThresholds, [saved])
}

export interface SpendAlert {
  percent: number
  threshold: number
  /** Smallest-unit amount; the API layer hands it over as a decimal string. */
  spent: number | string
  cap: number | string
  token: string
  dismiss: () => void
}

export interface PerAgentSpendAlert {
  agent: string
  percent: number
  threshold: number
  /** Smallest-unit amount; the API layer hands it over as a decimal string. */
  spent: number | string
  cap: number | string
  token: string
  dismiss: () => void
}

export interface KillSwitchAlert {
  active: boolean
  dismiss: () => void
}

export function useAlerts(): {
  spend: SpendAlert | null
  perAgentSpend: PerAgentSpendAlert[]
  killSwitch: KillSwitchAlert | null
} {
  const threshold = useSpendThreshold()
  const perAgentThresholds = usePerAgentThresholds()
  const summary = useSpendSummary()
  const pollingInterval = usePollingInterval()
  const policy = usePolicyState({ refetchInterval: policyPollingInterval(pollingInterval) })
  // Also kept here, so Dismiss works when this browser blocks storage.
  const [dismissed, setDismissed] = useState<readonly string[]>([])
  const dismiss = (key: string) => setDismissed((keys) => [...keys, key])
  const [killSwitchChange, setKillSwitchChange] = useState<boolean | null>(null)
  const [observed, setObserved] = useState<{ owner: string; active: boolean } | null>(null)

  // Only a confirmed policy read counts. If GET /policy is missing or
  // failing, the kill-switch state is unknown and nothing is reported.
  const policyState = policy.data?.available ? policy.data.data : null
  const owner = policyState?.owner
  const killSwitchActive = policyState?.kill_switch_active
  if (owner !== undefined && killSwitchActive !== undefined && (observed?.owner !== owner || observed.active !== killSwitchActive)) {
    // Compare with what this page last saw, or on first read with what this
    // browser last saw. The first time ever there's nothing to compare with.
    const lastSeen = observed?.owner === owner ? observed.active : readLastKillSwitch(owner)
    if (observed && observed.owner !== owner) setKillSwitchChange(null) // that alert was about another owner
    setObserved({ owner, active: killSwitchActive })
    if (lastSeen !== null && lastSeen !== killSwitchActive) setKillSwitchChange(killSwitchActive)
  }
  useEffect(() => {
    if (owner !== undefined && killSwitchActive !== undefined) writeLastKillSwitch(owner, killSwitchActive)
  }, [owner, killSwitchActive])

  let spend: SpendAlert | null = null
  const data = summary.data
  if (data && threshold !== null && spendThresholdReached(data.total_spent, data.cap, threshold)) {
    const key = spendDismissalKey(data.period_start, threshold)
    if (!dismissed.includes(key) && !isSpendAlertDismissed(key)) {
      spend = {
        percent: percentOfCap(data.total_spent, data.cap) ?? threshold,
        threshold,
        spent: data.total_spent,
        cap: data.cap,
        token: data.token,
        dismiss: () => {
          dismissSpendAlert(key)
          dismiss(key)
        },
      }
    }
  }

  const perAgentSpend: PerAgentSpendAlert[] = []
  if (data) {
    const agents = (data as SpendSummary & { by_agent?: AgentSpendRow[] }).by_agent ?? []
    for (const { agent, total_spent } of agents) {
      if (agent === null) continue
      const agentThreshold = perAgentThresholds[agent]
      if (agentThreshold === undefined || agentThreshold === null) continue // not set, or turned off
      // Agents share one daily cap, so each is measured against that.
      if (!agentSpendThresholdReached(total_spent, data.cap, agentThreshold)) continue
      const key = agentSpendDismissalKey(data.period_start, agent, agentThreshold)
      if (dismissed.includes(key)) continue
      perAgentSpend.push({
        agent,
        percent: percentOfCap(total_spent, data.cap) ?? agentThreshold,
        threshold: agentThreshold,
        spent: total_spent,
        cap: data.cap,
        token: data.token,
        // Until a reload: storage has room for one dismissal, and that belongs to the alert above.
        dismiss: () => dismiss(key),
      })
    }
  }

  return {
    spend,
    perAgentSpend,
    killSwitch: killSwitchChange === null ? null : { active: killSwitchChange, dismiss: () => setKillSwitchChange(null) },
  }
}
