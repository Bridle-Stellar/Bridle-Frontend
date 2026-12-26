/**
 * English messages: the source text and the fallback for every other language.
 * `{name}` marks a slot filled in by the app. See docs/translating.md.
 */
export const en = {
  'overview.loading': 'Loading overview…',
  'overview.checkingBlocked': 'Checking for blocked payments…',
  'overview.addingUpByAgent': 'Adding up spend by agent…',
  'overview.loadingActivity': 'Loading recent activity…',
  'overview.killSwitchCheckFailed': "Couldn't check the emergency-stop state.",
  'overview.activityFailed': "Couldn't load recent activity.",
  'overview.noPolicyTitle': 'No spending policy set up yet',
  'overview.noPolicyBody': "Get your agent's guardrails running in under a minute.",
  'overview.setUpPolicy': 'Set up policy →',

  'killSwitch.on': 'Emergency stop is ON — no payments can go through',
  'killSwitch.howToResume': "Turn it back off from the Policy page when you're ready to resume spending.",
  'killSwitch.viewerHowToResume': 'The policy owner must connect a wallet to resume spending.',

  'spending.title': "Today's spending",
  'spending.ofDailyCap': 'of {amount} daily cap',
  'spending.remaining': '{amount} remaining today',
  'spending.resetsAt': 'Resets at {utc} ({local} local) — in {countdown}',
  'spending.lessThanMinute': 'less than a minute',
  'spending.oneHour': '{count} hour',
  'spending.manyHours': '{count} hours',
  'spending.oneMinute': '{count} minute',
  'spending.manyMinutes': '{count} minutes',
  'spending.progressLabel': 'Share of daily cap spent',
  'spending.progressValue': '{percent}% of the daily cap spent',

  'lastRejection.title': 'Most recent blocked payment',
  'lastRejection.none': 'No blocked payments — everything the agent has tried has gone through.',
  'lastRejection.detail': '{amount} to {destination} · {time}',
  'lastRejection.learnMore': 'Learn more',

  'activity.title': 'Recent activity',
  'activity.viewAll': 'View all',
  'activity.none': 'No activity yet.',
  'activity.to': 'to {destination}',

  'agentSpend.title': 'Spent today, by agent',
  'agentSpend.sharedCap': 'All agents share one daily cap of {amount}.',
  'agentSpend.noAgents': 'No agents registered.',
  'agentSpend.unattributed': 'Not attributed to an agent',
  'agentSpend.onePayment': '{count} payment',
  'agentSpend.manyPayments': '{count} payments',
  'agentSpend.shareOfCap': '{share} of cap',
  'agentSpend.truncated':
    'Counted from the {counted} most recent of {total} approved payments today, so these totals may be low. The total under "Today\'s spending" is exact.',

  'language.title': 'Language',
  'language.label': 'Dashboard language',
  'language.note': "Parts of the dashboard that aren't translated yet stay in English. The setting is saved in this browser only.",
}

export type MessageKey = keyof typeof en

/** A translation may be incomplete: missing messages fall back to English. */
export type Messages = Partial<Record<MessageKey, string>>
