import type { ComponentType } from 'react'

/** Stands in for `open.tsx` in the public copy, which has no account. See `vite.config.ts`. */
export const AccountPanel: ComponentType | undefined = undefined

export async function openPersonal(root: HTMLElement) {
  if (!new URLSearchParams(window.location.search).has('handover')) return false
  const { openHandover } = await import('./HandoverPage')
  openHandover(root)
  return true
}
