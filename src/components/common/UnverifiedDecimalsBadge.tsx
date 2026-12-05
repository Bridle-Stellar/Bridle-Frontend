/** Marks an amount shown in raw integer units because its token's decimals haven't been verified (see src/lib/tokens.ts). */
export function UnverifiedDecimalsBadge() {
  return (
    <span
      className="ml-1.5 inline-flex items-center rounded-full border border-warning bg-warning-soft px-2 py-0.5 align-middle text-xs font-medium text-ink"
      title="Bridle doesn't know this token's decimal places, so the amount is shown in its raw on-chain units instead of guessing a scale."
    >
      Unknown token, decimals unverified
    </span>
  )
}
