import { useState, type FormEvent } from 'react'
import { previewPolicySpend } from '../api/policy'
import type { PolicyPreviewResponse } from '../api/types'
import { Card } from '../components/common/Card'
import { ErrorState } from '../components/common/ErrorState'
import { LoadingState } from '../components/common/LoadingState'
import { MoneyAmount } from '../components/common/MoneyAmount'
import { PolicyUnavailableNotice } from '../components/policy/PolicyUnavailableNotice'
import { usePolicyState } from '../hooks/usePolicy'
import { isValidAmountInput, toSmallestUnit } from '../lib/decimal'
import { describeRejection } from '../lib/rejectionReasons'
import { describeError } from '../lib/userMessage'
import { looksLikeStellarAddress } from '../lib/stellarAddress'
import { decimalsFor, symbolFor } from '../lib/tokens'

type FieldName = 'agent' | 'destination' | 'amount'
type FieldErrors = Partial<Record<FieldName, string>>

export function PaymentSimulatorPage() {
  const policy = usePolicyState()
  const [agent, setAgent] = useState('')
  const [destination, setDestination] = useState('')
  const [amount, setAmount] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [preview, setPreview] = useState<{ response: PolicyPreviewResponse; amount: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (policy.isLoading) return <LoadingState label="Loading policy…" />
  if (policy.isError) return <ErrorState message={describeError(policy.error)} onRetry={() => policy.refetch()} />
  if (!policy.data) return null
  if (!policy.data.available) return <PolicyUnavailableNotice />

  const state = policy.data.data
  const tokenSymbol = symbolFor(state.token)
  const selectedAgent = agent || state.agents[0] || ''

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors: FieldErrors = {}
    if (!selectedAgent) errors.agent = 'Select a registered agent.'
    if (!looksLikeStellarAddress(destination)) errors.destination = 'Enter a valid Stellar public address.'
    if (decimalsFor(state.token) === null) {
      errors.amount = `The ${tokenSymbol} token decimals are not verified, so this amount cannot be converted safely.`
    } else if (!isValidAmountInput(amount, state.token)) {
      errors.amount = `Enter a positive amount in ${tokenSymbol} with supported decimal precision.`
    }

    setFieldErrors(errors)
    setSubmitError(null)
    setPreview(null)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      const smallestUnit = toSmallestUnit(amount.trim(), state.token)
      const response = await previewPolicySpend({
        agent: selectedAgent,
        destination: destination.trim(),
        amount: smallestUnit,
      })
      setPreview({ response, amount: smallestUnit })
    } catch (error) {
      setSubmitError(describeError(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-ink">Payment simulator</h1>
        <p className="mt-1 text-sm text-ink-muted">Check a payment against the current policy. This does not submit a payment or change your policy.</p>
      </div>

      <Card title="Payment request">
        {state.agents.length === 0 && (
          <p role="alert" className="mb-4 rounded-md border border-warning bg-warning-soft px-3 py-2 text-sm text-ink">
            No registered agents are available to simulate.
          </p>
        )}

        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="simulator-agent" className="mb-1 block text-sm font-medium text-ink">Agent</label>
            <select
              id="simulator-agent"
              value={selectedAgent}
              onChange={(event) => {
                setAgent(event.target.value)
                setFieldErrors((current) => ({ ...current, agent: undefined }))
                setPreview(null)
                setSubmitError(null)
              }}
              aria-invalid={Boolean(fieldErrors.agent)}
              aria-describedby={fieldErrors.agent ? 'simulator-agent-error' : undefined}
              className="w-full rounded-md border border-border bg-paper px-3 py-2 text-sm text-ink"
            >
              {state.agents.length === 0 && <option value="">No registered agents</option>}
              {state.agents.map((address) => <option key={address} value={address}>{address}</option>)}
            </select>
            {fieldErrors.agent && <p id="simulator-agent-error" role="alert" className="mt-1 text-sm text-blocked">{fieldErrors.agent}</p>}
          </div>

          <div>
            <label htmlFor="simulator-destination" className="mb-1 block text-sm font-medium text-ink">Destination</label>
            <input
              id="simulator-destination"
              type="text"
              autoComplete="off"
              list="simulator-allowlist"
              value={destination}
              onChange={(event) => {
                setDestination(event.target.value)
                setFieldErrors((current) => ({ ...current, destination: undefined }))
                setPreview(null)
                setSubmitError(null)
              }}
              aria-invalid={Boolean(fieldErrors.destination)}
              aria-describedby={fieldErrors.destination ? 'simulator-destination-error' : undefined}
              placeholder="Stellar address (G…)"
              className="w-full rounded-md border border-border bg-paper px-3 py-2 text-sm font-mono text-ink"
            />
            <datalist id="simulator-allowlist">
              {state.allowlist.map((entry) => <option key={entry.destination} value={entry.destination}>{entry.category}</option>)}
            </datalist>
            {fieldErrors.destination && <p id="simulator-destination-error" role="alert" className="mt-1 text-sm text-blocked">{fieldErrors.destination}</p>}
          </div>

          <div>
            <label htmlFor="simulator-amount" className="mb-1 block text-sm font-medium text-ink">Amount in {tokenSymbol}</label>
            <input
              id="simulator-amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value)
                setFieldErrors((current) => ({ ...current, amount: undefined }))
                setPreview(null)
                setSubmitError(null)
              }}
              aria-invalid={Boolean(fieldErrors.amount)}
              aria-describedby={fieldErrors.amount ? 'simulator-amount-error' : undefined}
              placeholder="e.g. 5.25"
              className="w-full rounded-md border border-border bg-paper px-3 py-2 text-sm text-ink"
            />
            {fieldErrors.amount && <p id="simulator-amount-error" role="alert" className="mt-1 text-sm text-blocked">{fieldErrors.amount}</p>}
          </div>

          {submitError && <p role="alert" className="text-sm text-blocked">{submitError}</p>}

          <button
            type="submit"
            disabled={submitting || state.agents.length === 0}
            className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-40"
          >
            {submitting ? 'Checking policy…' : 'Check payment'}
          </button>
        </form>
      </Card>

      {preview && (
        <Card title="Preview result">
          <div
            role="status"
            aria-live="polite"
            className={`space-y-2 rounded-md border px-3 py-3 ${preview.response.outcome === 'allowed' ? 'border-healthy bg-healthy-soft' : 'border-blocked bg-blocked-soft'}`}
          >
            <p className="font-semibold text-ink">{preview.response.outcome === 'allowed' ? 'This payment would be allowed' : 'This payment would be blocked'}</p>
            <p className="text-sm text-ink">{preview.response.outcome === 'allowed' ? 'The request fits the current policy.' : describeRejection(preview.response.reason)}</p>
            {preview.response.message && <p className="text-sm text-ink-muted">{preview.response.message}</p>}
            <p className="text-sm text-ink">Amount: <MoneyAmount amount={preview.amount} token={state.token} /></p>
          </div>
        </Card>
      )}
    </div>
  )
}