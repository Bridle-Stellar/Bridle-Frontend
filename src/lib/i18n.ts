import { en, type MessageKey, type Messages } from '../i18n/en'

/** Language choice and message lookup. The choice is saved in this browser only. */

export const DEFAULT_LANGUAGE = 'en'
const STORAGE_KEY = 'bridle.language'
const CHANGE_EVENT = 'bridle:language'

export interface Language {
  code: string
  /** The language's own name, as shown in the selector. */
  name: string
  messages: Messages
}

// Add a translation here. See docs/translating.md.
const languages: Language[] = [{ code: DEFAULT_LANGUAGE, name: 'English', messages: en }]

export function availableLanguages(): readonly Language[] {
  return languages
}

/** Adds a language at runtime and returns a function that removes it. Used by tests. */
export function registerLanguage(language: Language): () => void {
  languages.push(language)
  return () => {
    languages.splice(languages.indexOf(language), 1)
  }
}

const isAvailable = (code: string | null): code is string => languages.some((language) => language.code === code)

const browserStorage = (): Storage | undefined => (typeof localStorage === 'undefined' ? undefined : localStorage)

// Holds the choice for this page load when storage is blocked.
let unsaved: string | null = null

/** Anything unknown in storage (old, edited by hand, removed language) means English. */
export function readLanguage(storage = browserStorage()): string {
  let saved = unsaved
  if (saved === null) {
    try {
      saved = storage?.getItem(STORAGE_KEY) ?? null
    } catch {
      saved = null
    }
  }
  return isAvailable(saved) ? saved : DEFAULT_LANGUAGE
}

export function writeLanguage(code: string, storage = browserStorage()): void {
  if (!isAvailable(code)) return
  try {
    storage?.setItem(STORAGE_KEY, code)
    unsaved = null
  } catch {
    unsaved = code
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** For useSyncExternalStore: fires when the language changes in this tab or another one. */
export function subscribeToLanguage(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

/** The message in `code`, or English when it's missing or empty. */
export function messageFor(code: string, key: MessageKey): string {
  return languages.find((language) => language.code === code)?.messages[key] || en[key]
}

/** Fills `{name}` slots. An unknown slot is left visible instead of silently dropped. */
export function fillMessage(message: string, values: Record<string, string | number> = {}): string {
  return message.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot))
}
