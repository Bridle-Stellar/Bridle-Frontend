/** The page's <main>; the skip link and focus recovery both land here. */
export const MAIN_CONTENT_ID = 'main-content'

/**
 * Moves focus to a region such as <main> or a card. Used when the element that
 * had focus is about to disappear, so keyboard users aren't dropped back to
 * the top of the page. Falls back to <main> when there's no usable target.
 */
export function focusRegion(target?: HTMLElement | null) {
  const region = target?.isConnected ? target : document.getElementById(MAIN_CONTENT_ID)
  if (!region) return
  if (!region.hasAttribute('tabindex')) region.setAttribute('tabindex', '-1')
  region.focus()
}
