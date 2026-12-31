# Translating the dashboard

The dashboard falls back to English for anything not translated. So far the
Overview screen and the language setting can be translated; other screens, and
messages shared with them (error boxes, status pills, blocked-payment reasons),
are English only.

## Add a language

1. Create `src/i18n/<code>.ts`, using the language's
   [BCP 47 code](https://developer.mozilla.org/en-US/docs/Glossary/BCP_47_language_tag)
   (`ha` for Hausa):

   ```ts
   import type { Messages } from './en'

   export const ha: Messages = {
     // Copy keys from en.ts and translate the text on the right.
   }
   ```

2. Add it to the `languages` list in `src/lib/i18n.ts`, with the language's own
   name (for example `Hausa`).

The language selector appears in Settings once there are two languages.

## Rules

- Keep every `{name}` slot. You may move it to where your language needs it.
  The app fills it in; amounts are always formatted by the app, never typed
  into a translation.
- Don't translate keys (the text on the left).
- Messages about the emergency stop, limits and blocked payments must be exact.
  Have a second fluent speaker review them.
- `agentSpend.onePayment` is used for exactly one payment,
  `agentSpend.manyPayments` for every other count.
- Dates and relative times ("2 hours ago") follow the browser's language, not
  this setting.
