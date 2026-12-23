import type { ReactNode } from 'react'
import type { ComponentPropsWithoutRef } from 'react'

export type ExternalLinkProps = Omit<ComponentPropsWithoutRef<'a'>, 'target' | 'rel' | 'referrerPolicy'> & {
  href: string
  children: ReactNode
}

/**
 * Shared anchor for links that leave the app.
 *
 * Always opens in a new tab and hardens the new tab against
 * reverse-tabnabbing and referrer leakage: `rel="noopener noreferrer"`
 * plus `referrerPolicy="no-referrer"`. Use this instead of a raw `<a>`
 * whenever the href points outside Bridle.
 */
export function ExternalLink({ href, children, ...props }: ExternalLinkProps) {
  return (
    <a {...props} href={href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
      {children}
    </a>
  )
}

export default ExternalLink
