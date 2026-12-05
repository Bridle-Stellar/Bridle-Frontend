/** Shown wherever a screen needs full policy state (limits, allowlist, agents, kill switch) and GET /policy has 404'd, i.e. Bridle Backend is older than 0.2.0. */
export function PolicyUnavailableNotice() {
  return (
    <div className="rounded-lg border border-warning bg-warning-soft p-4 text-sm">
      <p className="font-medium text-ink">Can't confirm current policy details</p>
      <p className="mt-1 text-ink-muted">
        This Bridle Backend can't report the current limits, allowlist, agents or emergency-stop state, so none are
        shown rather than a guess. Reading them needs Bridle Backend 0.2.0 or later; ask the operator to upgrade.
      </p>
    </div>
  )
}
