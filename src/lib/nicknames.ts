/**
 * Local-only address nicknames stored in browser localStorage.
 * Nothing is ever sent to any server.
 */

export const NICKNAMES_STORAGE_KEY = 'bridle.nicknames'
const CHANGE_EVENT = 'bridle:nicknames'

export type NicknameMap = Record<string, string>

const browserStorage = (): Storage | undefined => (typeof localStorage === 'undefined' ? undefined : localStorage)

function safeGet(storage: Storage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null
  } catch {
    return null
  }
}

function safeSet(storage: Storage | undefined, key: string, value: string): void {
  try {
    storage?.setItem(key, value)
  } catch {
    // Storage blocked or full; ignore so the UI never crashes.
  }
}

function safeRemove(storage: Storage | undefined, key: string): void {
  try {
    storage?.removeItem(key)
  } catch {
    // Storage blocked; ignore.
  }
}

function notifyChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CHANGE_EVENT))
  }
}

export function parseNicknames(raw: string | null): NicknameMap {
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const result: NicknameMap = {}
    for (const [address, label] of Object.entries(parsed)) {
      if (typeof label === 'string') {
        const trimmedAddress = address.trim()
        const trimmedLabel = label.trim()
        if (trimmedAddress && trimmedLabel) {
          result[trimmedAddress] = trimmedLabel
        }
      }
    }
    return result
  } catch {
    return {}
  }
}

export function readNicknames(storage = browserStorage()): NicknameMap {
  return parseNicknames(safeGet(storage, NICKNAMES_STORAGE_KEY))
}

export function getNickname(address: string, storage = browserStorage()): string | null {
  const key = address.trim()
  if (!key) return null
  return readNicknames(storage)[key] ?? null
}

export function setNickname(address: string, nickname: string, storage = browserStorage()): void {
  const key = address.trim()
  if (!key) return
  const trimmed = nickname.trim()
  const current = readNicknames(storage)
  if (!trimmed) {
    if (!(key in current)) return
    delete current[key]
  } else {
    current[key] = trimmed
  }
  safeSet(storage, NICKNAMES_STORAGE_KEY, JSON.stringify(current))
  notifyChange()
}

export function removeNickname(address: string, storage = browserStorage()): void {
  const key = address.trim()
  if (!key) return
  const current = readNicknames(storage)
  if (!(key in current)) return
  delete current[key]
  safeSet(storage, NICKNAMES_STORAGE_KEY, JSON.stringify(current))
  notifyChange()
}

export function clearNicknames(storage = browserStorage()): void {
  safeRemove(storage, NICKNAMES_STORAGE_KEY)
  notifyChange()
}

export function exportNicknamesJson(storage = browserStorage()): string {
  return JSON.stringify(readNicknames(storage), null, 2)
}

/** For useSyncExternalStore: fires when nicknames change in this tab or another one. */
export function subscribeToNicknames(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}
