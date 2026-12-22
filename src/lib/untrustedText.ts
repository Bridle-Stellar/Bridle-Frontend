/**
 * Defensive display handling for strings received from the backend or wallet.
 * React escapes text by default; this helper removes characters that can
 * spoof displayed text, and bounds text that could otherwise make the UI
 * unreasonably wide or hide useful content.
 */

const CONTROL_AND_FORMAT_CHARACTERS = /[\p{Cc}\p{Cf}]/gu

export function stripUntrustedCharacters(value: string): string {
  return value.replace(CONTROL_AND_FORMAT_CHARACTERS, '')
}

export function truncateText(value: string, maxLength: number): string {
  const clean = stripUntrustedCharacters(value)
  if (!Number.isFinite(maxLength) || maxLength <= 0) return ''

  const characters = Array.from(clean)
  if (characters.length <= maxLength) return clean
  return `${characters.slice(0, maxLength).join('')}…`
}

export function sanitizeText(value: string, maxLength: number): string {
  return truncateText(value.trim(), maxLength)
}
