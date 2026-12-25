import { useEffect, useState } from 'react'
import { defaultPreferences, readPreferences } from '../../storage/preferences'
import { defaultScheme, schemeFor } from './LastLayerDiagram'

/** The colours of the cube as the solver holds it. With white on top, yellow pictures would show another case. */
export function useColourScheme() {
  const [scheme, setScheme] = useState(() => schemeFor(defaultPreferences.diagramTopColor, defaultPreferences.diagramFrontColor) ?? defaultScheme)
  useEffect(() => {
    let cancelled = false
    void readPreferences()
      .then((prefs) => { if (!cancelled) setScheme(schemeFor(prefs.diagramTopColor, prefs.diagramFrontColor) ?? defaultScheme) })
      .catch(() => undefined)
    return () => { cancelled = true }
  }, [])
  return scheme
}
