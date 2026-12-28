import { useEffect } from 'react'
import { repositories } from '../../../storage/database'

export type Practised = { what: 'cases' | 'cross' | 'pairs' }
export const PRACTISED_KEY = 'trainer-practised'
export const FIRST_PRACTISED: Practised = { what: 'cases' }

/** Train opens again with what was practised last. */
export function usePractised(what: Practised['what']) {
  useEffect(() => { void repositories.settings.put({ key: PRACTISED_KEY, value: { what } }).catch(() => undefined) }, [what])
}
