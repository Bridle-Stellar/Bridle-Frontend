import type { PolicyStateResult } from '../../api/policy'
import { useTranslation } from '../../hooks/useTranslation'
import { useOptionalWallet } from '../../context/walletState'
import { PolicyUnavailableNotice } from '../policy/PolicyUnavailableNotice'

/** Kill-switch state is safety-critical, so this never guesses: if the backend can't confirm it, say so instead of assuming "off". */
export function KillSwitchBanner({ policy }: { policy: PolicyStateResult }) {
  const { t } = useTranslation()
  const wallet = useOptionalWallet()
  if (!policy.available) return <PolicyUnavailableNotice />
  if (!policy.data.kill_switch_active) return null

  return (
    <div className="rounded-lg border border-blocked bg-blocked-soft p-4 text-sm">
      <p className="font-semibold text-blocked">{t('killSwitch.on')}</p>
      <p className="mt-1 text-ink-muted">{t(wallet?.isViewer ? 'killSwitch.viewerHowToResume' : 'killSwitch.howToResume')}</p>
    </div>
  )
}
