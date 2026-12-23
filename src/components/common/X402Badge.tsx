/** Compute a sanitized tooltip for an x402 resource URL. */
function resourceUrlTooltip(resource_url: string | null): string {
  const badgeTitle =
    'Paid to an x402 API. Bridle authorized and recorded the spend on-chain; the API\'s facilitator settled the transfer, so there is no payment hash here.'

  if (!resource_url) {
    return badgeTitle
  }

  try {
    const parsed = new URL(resource_url)
    const host = parsed.hostname
    const path = parsed.pathname || '/'
    // Truncate path accessibly: show first/last chars if too long
    const truncatedPath =
      path.length > 40
        ? `${path.slice(0, 20)}…${path.slice(-20)}`
        : path

    return `x402 resource: ${host}${truncatedPath}`
  } catch {
    // If URL parsing fails, fall back to showing the raw URL in tooltip
    return resource_url
  }
}

/** Shown next to an approved x402 payment. See src/lib/x402.ts. */
export function X402Badge({ resource_url = null }: { resource_url?: string | null }) {
  const tooltip = resourceUrlTooltip(resource_url)

  return (
    <span
      className="inline-flex items-center rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent"
      title={tooltip}
    >
      x402 · authorized, settled by the API
    </span>
  )
}
