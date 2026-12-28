import { useId } from 'react'
import { useTranslation } from '../../hooks/useTranslation'
import { availableLanguages, writeLanguage } from '../../lib/i18n'
import { Card } from '../common/Card'

/** Hidden until there is a second language to choose. */
export function LanguageSettingsCard() {
  const { language, t } = useTranslation()
  const selectId = useId()
  const languages = availableLanguages()
  if (languages.length < 2) return null

  return (
    <Card title={t('language.title')}>
      <label htmlFor={selectId} className="block text-sm text-ink-muted">
        {t('language.label')}
      </label>
      <select
        id={selectId}
        value={language}
        onChange={(event) => writeLanguage(event.target.value)}
        className="mt-1 rounded-md border border-border bg-paper px-3 py-2 text-sm text-ink"
      >
        {languages.map((option) => (
          <option key={option.code} value={option.code} lang={option.code}>
            {option.name}
          </option>
        ))}
      </select>
      <p className="mt-3 text-xs text-ink-muted">{t('language.note')}</p>
    </Card>
  )
}
