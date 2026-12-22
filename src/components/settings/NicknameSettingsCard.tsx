import { useState, type FormEvent } from 'react'
import { useNicknames } from '../../hooks/useNicknames'
import { downloadTextFile } from '../../lib/download'
import { shortenAddress } from '../../lib/format'
import { looksLikeStellarAddress } from '../../lib/stellarAddress'
import { Card } from '../common/Card'

export function NicknameSettingsCard() {
  const { nicknames, setNickname, removeNickname, clearNicknames, exportNicknamesJson } = useNicknames()
  const [address, setAddress] = useState('')
  const [label, setLabel] = useState('')
  const [error, setError] = useState<string | null>(null)

  const entries = Object.entries(nicknames)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmedAddress = address.trim()
    const trimmedLabel = label.trim()
    if (!looksLikeStellarAddress(trimmedAddress)) {
      setError('Enter a valid Stellar address (starts with G, 56 characters).')
      return
    }
    if (!trimmedLabel) {
      setError('Enter a nickname.')
      return
    }
    setNickname(trimmedAddress, trimmedLabel)
    setAddress('')
    setLabel('')
    setError(null)
  }

  function handleExport() {
    downloadTextFile('bridle-nicknames.json', exportNicknamesJson(), 'application/json;charset=utf-8')
  }

  return (
    <Card
      title="Address nicknames"
      action={
        entries.length > 0 ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper-muted"
            >
              Export
            </button>
            <button
              type="button"
              onClick={clearNicknames}
              className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-danger hover:bg-paper-muted"
            >
              Clear
            </button>
          </div>
        ) : undefined
      }
    >
      <p className="text-xs text-ink-muted">
        Short names for agents and merchants. Stored only in this browser&apos;s localStorage and never leave your device.
      </p>

      <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="flex-1">
          <label htmlFor="nickname-address" className="sr-only">
            Stellar address
          </label>
          <input
            id="nickname-address"
            type="text"
            value={address}
            onChange={(e) => {
              setAddress(e.target.value)
              if (error) setError(null)
            }}
            placeholder="Stellar address (G...)"
            className="w-full rounded-md border border-border bg-paper px-3 py-1.5 font-mono text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>
        <div className="sm:w-44">
          <label htmlFor="nickname-label" className="sr-only">
            Nickname
          </label>
          <input
            id="nickname-label"
            type="text"
            value={label}
            onChange={(e) => {
              setLabel(e.target.value)
              if (error) setError(null)
            }}
            placeholder="Nickname"
            maxLength={40}
            className="w-full rounded-md border border-border bg-paper px-3 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="shrink-0 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:bg-accent-hover"
        >
          Save
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      )}

      {entries.length === 0 ? (
        <p className="mt-3 text-xs text-ink-muted">No nicknames saved yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {entries.map(([addr, name]) => (
            <li key={addr} className="flex items-center justify-between gap-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{name}</p>
                <p className="truncate font-mono text-xs text-ink-muted" title={addr}>
                  {shortenAddress(addr, 8, 6)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => removeNickname(addr)}
                aria-label={`Remove nickname for ${name}`}
                className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-ink-muted hover:bg-paper-muted hover:text-danger"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
