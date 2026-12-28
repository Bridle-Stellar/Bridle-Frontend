import { afterEach, describe, expect, it } from 'vitest'
import { en } from '../i18n/en'
import { fillMessage, messageFor, readLanguage, registerLanguage, writeLanguage } from './i18n'

let remove: (() => void) | undefined
const addTestLanguage = () => {
  remove = registerLanguage({ code: 'xx', name: 'Testish', messages: { 'activity.title': 'Zzz activity', 'activity.none': '' } })
}
afterEach(() => {
  remove?.()
  remove = undefined
})

describe('language choice', () => {
  it('is English until one is chosen, and remembers the choice', () => {
    addTestLanguage()
    expect(readLanguage()).toBe('en')
    writeLanguage('xx')
    expect(readLanguage()).toBe('xx')
    expect(localStorage.getItem('bridle.language')).toBe('xx')
  })

  it('ignores a language that does not exist, stored or chosen', () => {
    localStorage.setItem('bridle.language', '__proto__')
    expect(readLanguage()).toBe('en')
    writeLanguage('nope')
    expect(localStorage.getItem('bridle.language')).toBe('__proto__')
  })

  it('still applies the choice when storage is blocked', () => {
    addTestLanguage()
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    } as unknown as Storage
    expect(readLanguage(blocked)).toBe('en')
    writeLanguage('xx', blocked)
    expect(readLanguage(blocked)).toBe('xx')
    writeLanguage('en')
    expect(readLanguage()).toBe('en')
  })
})

describe('messages', () => {
  it('falls back to English when a translation is missing or empty', () => {
    addTestLanguage()
    expect(messageFor('xx', 'activity.title')).toBe('Zzz activity')
    expect(messageFor('xx', 'activity.none')).toBe(en['activity.none'])
    expect(messageFor('xx', 'activity.viewAll')).toBe(en['activity.viewAll'])
  })

  it('fills slots and leaves unknown ones visible', () => {
    expect(fillMessage('{a} of {b}', { a: 1 })).toBe('1 of {b}')
  })
})
