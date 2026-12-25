import { useEffect, useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import { caseLabel } from '../../coaching/caseNames'
import { composeSpot, pickFocus, type SpotTarget } from '../../coaching/compose'
import { gradeSolve, solveTrace } from '../../coaching/feedback'
import { readSolve } from '../../coaching/reading'
import { startRun } from '../../coaching/run/savedRun'
import { skillProgress } from '../../coaching/skills'
import type { SolveRecord, StageRecord, TrainerAttempt } from '../../domain/models'
import { repositories } from '../../storage/database'
import { bandPrimary } from '../ui/Page'
import { TurnTrace } from './TurnTrace'

export function SolveCoachLine({ solve, stages }: { solve: SolveRecord; stages: StageRecord[] }) {
  const [attempts, setAttempts] = useState<TrainerAttempt[]>()
  useEffect(() => { void repositories.attempts.all().then(setAttempts).catch(() => setAttempts([])) }, [])
  const focus = useMemo(() => pickFocus(skillProgress('cross', attempts ?? []), skillProgress('flow', attempts ?? [])), [attempts])
  const reading = useMemo(() => readSolve(solve, stages), [solve, stages])
  if (!attempts || !reading || solve.penalty === 'dnf') return null

  const verdict = gradeSolve(solve, stages, focus)
  const trace = solveTrace(solve, stages)
  const broke = [reading.oll, reading.pll].find((entry) => entry && entry.stopsInside > 0 && entry.stage.caseId && !entry.stage.caseId.endsWith('-skip'))
  const target: SpotTarget | undefined = !verdict.clean ? { skill: focus } : broke ? { caseId: broke.stage.caseId! } : undefined

  return (
    <section aria-label="Coach on this solve" className={css({ w: 'full', maxW: '46rem', borderRadius: 'card', p: { base: '4', md: '6' }, display: 'flex', flexDirection: 'column', gap: '4', color: 'body', bg: verdict.clean ? 'go' : 'stop', '& [data-join]': { color: 'body' } })}>
      <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '3' })}>
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '1', flex: '1', minW: '15rem' })}>
          <h2 className={css({ fontSize: { base: 'xl', md: '30px' }, lineHeight: '1.05', fontWeight: 'heavy', letterSpacing: '-0.03em', textWrap: 'balance' })}>{verdict.headline}</h2>
          <p className={css({ fontSize: 'md', lineHeight: '1.45', fontWeight: 'medium' })}>{verdict.cue}</p>
        </div>
        {target && <button type="button" className={bandPrimary} onClick={() => void startRun(composeSpot({ attempts }, target))}>{'caseId' in target ? `Drill ${caseLabel(target.caseId, broke?.stage.caseName)}` : 'Drill that now'}</button>}
      </div>
      {trace && <TurnTrace trace={trace} />}
    </section>
  )
}
