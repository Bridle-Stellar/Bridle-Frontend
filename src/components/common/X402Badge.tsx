/** Shown next to an approved x402 payment. See src/lib/x402.ts. */
export function X402Badge() {
  return (
    <span
      className="inline-flex items-center rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent"
      title="Paid to an x402 API. Bridle authorized and recorded the spend on-chain; the API's facilitator settled the transfer, so there is no payment hash here."
    >
      x402 · authorized, settled by the API
    </span>
  )
}
