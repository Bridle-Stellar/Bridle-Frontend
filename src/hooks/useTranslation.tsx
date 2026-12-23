import { Fragment, useEffect, useSyncExternalStore, type ReactNode } from 'react'
import type { MessageKey } from '../i18n/en'
import { DEFAULT_LANGUAGE, fillMessage, messageFor, readLanguage, subscribeToLanguage } from '../lib/i18n'

/** Messages in the chosen language. Needs no provider. */
export function useTranslation() {
  const language = useSyncExternalStore(subscribeToLanguage, () => readLanguage(), () => DEFAULT_LANGUAGE)

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  return {
    language,
    t: (key: MessageKey, values?: Record<string, string | number>) => fillMessage(messageFor(language, key), values),
    /** Like `t`, for slots that hold elements, such as `<MoneyAmount>`. */
    rich: (key: MessageKey, slots: Record<string, ReactNode>) =>
      messageFor(language, key)
        .split(/(\{\w+\})/)
        .filter(Boolean)
        .map((part, index) => {
          const name = /^\{(\w+)\}$/.exec(part)?.[1]
          return <Fragment key={index}>{name !== undefined && name in slots ? slots[name] : part}</Fragment>
        }),
  }
}
