import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { registerLanguage, writeLanguage } from '../../lib/i18n'
import { SpendProgressCard } from '../overview/SpendProgressCard'
import { summary } from '../../test/fixtures'
import { LanguageSettingsCard } from './LanguageSettingsCard'

let remove: (() => void) | undefined
afterEach(() => {
  writeLanguage('en')
  remove?.()
  remove = undefined
})

describe('LanguageSettingsCard', () => {
  it('is hidden while English is the only language', () => {
    const { container } = render(<LanguageSettingsCard />)
    expect(container).toBeEmptyDOMElement()
  })

  it('switches the language, keeping amounts formatted by the app', async () => {
    remove = registerLanguage({ code: 'xx', name: 'Testish', messages: { 'spending.ofDailyCap': 'limit {amount} zz' } })
    const user = userEvent.setup()
    render(
      <>
        <LanguageSettingsCard />
        <SpendProgressCard summary={summary()} />
      </>,
    )
    await user.selectOptions(screen.getByRole('combobox', { name: 'Dashboard language' }), 'xx')
    expect(screen.getByText(/^limit/)).toHaveTextContent('limit 100 XLM zz')
    // Not translated: falls back to English.
    expect(screen.getByRole('heading', { name: "Today's spending" })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('xx')
  })
})
