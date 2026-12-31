/**
 * Hausa (ha) translation strings for OverviewPage (`src/pages/OverviewPage.tsx`).
 *
 * Technical terms:
 * - "policy" -> "tsari" / "tsarin kashe kuɗi"
 * - "agent" -> "wakili"
 * - "emergency-stop" -> "dakatarwar gaggawa"
 */
export const overviewHa = {
  loadingOverview: 'Ana loda taƙaitaccen bayani…',
  emergencyStopError: 'Ba a iya duba yanayin dakatarwar gaggawa ba.',
  noPolicyTitle: 'Ba a saita tsarin kashe kuɗi ba tukuna',
  noPolicyDescription: 'Saita ƙa’idodin wakilin ku cikin ƙasa da minti ɗaya.',
  setupPolicyCta: 'Saita tsari →',
  checkingBlockedPayments: 'Ana duba biyan kuɗin da aka toshe…',
  addingSpendByAgent: 'Ana haɗa kashe kuɗin kowane wakili…',
  loadingRecentActivity: 'Ana loda ayyukan baya-bayan nan…',
  recentActivityError: 'Ba a iya loda ayyukan baya-bayan nan ba.',
} as const

export type OverviewHaStrings = typeof overviewHa
