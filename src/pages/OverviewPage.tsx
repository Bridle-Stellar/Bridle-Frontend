import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AgentSpendCard } from '../components/overview/AgentSpendCard'
import { KillSwitchBanner } from '../components/overview/KillSwitchBanner'
import { LastRejectionCard } from '../components/overview/LastRejectionCard'
import { RecentActivityList } from '../components/overview/RecentActivityList'
import { SpendProgressCard } from '../components/overview/SpendProgressCard'
import { ErrorState } from '../components/common/ErrorState'
import { CardSkeleton, ListSkeleton } from '../components/common/Skeleton'
import { useOptionalWallet } from '../context/walletState'
import { useAgentSpendToday } from '../hooks/useAgentSpendToday'
import { useLastRejection } from '../hooks/useLastRejection'
import { usePolicyState } from '../hooks/usePolicy'
import { useSpendSummary } from '../hooks/useSpendSummary'
import { useTranslation } from '../hooks/useTranslation'
import { useRecentTransactions } from '../hooks/useTransactions'
import { spendByAgent, spendByAgentFromSummary, type AgentSpendRange } from '../lib/agentSpend'
import { describeError } from '../lib/userMessage'

// Matches SpendProgressCard: headline amount, progress bar, remaining line.
const SPENDING_LINES = ['h-8 w-1/2', 'h-2 w-full', 'h-5 w-1/3']

export function OverviewPage() {
  const wallet = useOptionalWallet()
  const summary = useSpendSummary()
  const recent = useRecentTransactions()
  const lastRejection = useLastRejection()
  const policy = usePolicyState()
  const agentSpend = useAgentSpendToday()
  const { t } = useTranslation()

  if (summary.isLoading) return <LoadingState label={t('overview.loading')} />
  if (summary.isError || !summary.data) {
    return <>{heading}<ErrorState message={describeError(summary.error)} onRetry={() => summary.refetch()} /></>
  }

  const looksUnconfigured = !wallet?.isViewer && policy.data?.available && policy.data.data.daily_cap === '0' && policy.data.data.allowlist.length === 0

  return (
    <div className="space-y-4">
      {heading}
      {policy.isError ? (
        <ErrorState message={t('overview.killSwitchCheckFailed')} onRetry={() => policy.refetch()} />
      ) : (
        policy.data && <KillSwitchBanner policy={policy.data} />
      )}

      {looksUnconfigured && (
        <div className="rounded-lg border border-accent bg-accent-soft p-4 text-sm">
          <p className="font-medium text-ink">{t('overview.noPolicyTitle')}</p>
          <p className="mt-1 text-ink-muted">{t('overview.noPolicyBody')}</p>
          <Link to="/onboarding" className="mt-2 inline-block font-medium text-accent hover:text-accent-hover">
            {t('overview.setUpPolicy')}
          </Link>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <SpendProgressCard summary={summary.data} />
        {lastRejection.isLoading ? <LoadingState label={t('overview.checkingBlocked')} /> : <LastRejectionCard transaction={lastRejection.data} />}
      </div>

      {policy.data?.available &&
        (agentSpend.isLoading ? (
          <LoadingState label={t('overview.addingUpByAgent')} />
        ) : agentSpend.isError ? (
          <ErrorState message={describeError(agentSpend.error)} onRetry={() => agentSpend.refetch()} />
        ) : (
          <AgentSpendCard
            rows={spendByAgent(agentSpend.transactions, policy.data.data.agents)}
            token={summary.data.token}
            cap={summary.data.cap}
            truncated={agentSpend.truncated}
            countedPayments={agentSpend.transactions.length}
            totalPayments={agentSpend.totalApprovedToday}
          />
        ))}

      {recent.isLoading ? (
        <LoadingState label={t('overview.loadingActivity')} />
      ) : recent.isError ? (
        <ErrorState message={t('overview.activityFailed')} onRetry={() => recent.refetch()} />
      ) : (
        <RecentActivityList transactions={recent.data?.items ?? []} />
      )}
    </div>
  )
}
