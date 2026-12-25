import { useSyncExternalStore } from 'react'
import type { Section } from './route'

export type Look = 'light' | 'dark'

const KEY = 'smartcube.look'
const listeners = new Set<() => void>()

const stored = (): Look => {
  try { return window.localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light' } catch { return 'light' }
}
const paint = (look: Look) => { document.documentElement.classList.toggle('dark', look === 'dark') }

export function setLook(look: Look) {
  try { window.localStorage.setItem(KEY, look) } catch { return paint(look) }
  paint(look)
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  const onStorage = (event: StorageEvent) => { if (event.key === KEY) { paint(stored()); listener() } }
  listeners.add(listener)
  window.addEventListener('storage', onStorage)
  return () => { listeners.delete(listener); window.removeEventListener('storage', onStorage) }
}

export function useLook() {
  return [useSyncExternalStore(subscribe, stored), setLook] as const
}

export type Face = { face: string; onFace: string; tint: string }

export const FACES: Record<Section, Face> = {
  coach: { face: '#ffd500', onFace: '#101114', tint: '#ffd500' },
  solve: { face: '#12b65a', onFace: '#101114', tint: '#2fd277' },
  train: { face: '#ff7a1f', onFace: '#101114', tint: '#ff8f42' },
  stats: { face: '#0b5bd3', onFace: '#ffffff', tint: '#6ea8ff' },
  sheets: { face: '#ffffff', onFace: '#101114', tint: '#ffffff' },
  browse: { face: '#d1202a', onFace: '#ffffff', tint: '#ff7a80' },
  settings: { face: '#b4b9c2', onFace: '#101114', tint: '#b4b9c2' }
}

export function paintFace(section: Section) {
  const root = document.documentElement
  root.style.setProperty('--face', FACES[section].face)
  root.style.setProperty('--on-face', FACES[section].onFace)
}
