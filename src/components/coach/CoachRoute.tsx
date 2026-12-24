import type { RunKind } from '../../coaching/run/savedRun'
import { CoachHome } from './CoachHome'
import { CoachSession } from './CoachSession'

const KINDS: Record<string, RunKind> = { session: 'session', drill: 'drill' }

export function CoachRoute({ detail }: { detail?: string }) {
  const kind = detail ? KINDS[detail] : undefined
  return kind ? <CoachSession key={kind} kind={kind} /> : <CoachHome />
}
