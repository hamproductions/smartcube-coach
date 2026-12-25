import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

/** Browsers allow only a few WebGL contexts, so a page keeps the two cubes used last and the rest stand still. */
const MOST_LIVE = 2

type Live = { ids: string[]; wake: (id: string) => void }

const LiveCubes = createContext<Live | undefined>(undefined)

export function LiveCubesProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([])
  const wake = useCallback((id: string) => setIds((current) => (current.includes(id) ? current : [...current, id].slice(-MOST_LIVE))), [])
  const value = useMemo(() => ({ ids, wake }), [ids, wake])
  return <LiveCubes.Provider value={value}>{children}</LiveCubes.Provider>
}

export function useLiveCube(id: string) {
  const shared = useContext(LiveCubes)
  return { live: shared ? shared.ids.includes(id) : true, wake: () => shared?.wake(id) }
}
