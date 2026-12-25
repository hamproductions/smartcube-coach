import { useEffect, useMemo, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { navigate, routeHref } from '../../../app/route'
import { clearPlanHandoff, setPlanHandoff } from '../../../coaching/handoff'
import { PLAN, drillProgress, presetCaseIds, startOfToday, type PlanDrill } from '../../../coaching/plan'
import type { TrainerAttempt } from '../../../domain/models'
import { repositories } from '../../../storage/database'
import { caseRecords } from '../../../coaching/run/caseRecords'
import { caseTitle, hasOwnName } from '../../../domain/caseTitle'
import { CasePicture } from '../../ui/CaseTag'
import { Face } from '../../ui/Face'
import { PageHeader, Section, card, mono, pageFrame, secondaryButton } from '../../ui/Page'
import { writeChoice, writeIdList } from '../f2l/remember'
import { trainerById } from '../trainers'

async function launch(drill: PlanDrill) {
  const preset = drill.preset
  clearPlanHandoff()
  if (preset?.kind === 'cases') {
    await repositories.settings.put({ key: 'trainer-cases', value: { set: preset.set, subset: 'All', learning: 'All', mode: preset.mode, chosen: true } })
    setPlanHandoff({ trainer: 'cases', caseIds: preset.ids })
  }
  if (preset?.kind === 'time-attack') {
    const stored = await repositories.settings.get('trainer-time-attack')
    const previous = stored && typeof stored.value === 'object' && stored.value ? stored.value : {}
    await repositories.settings.put({ key: 'trainer-time-attack', value: { ...previous, set: preset.set, order: preset.ids } })
  }
  if (preset?.kind === 'f2l') {
    writeIdList('f2l-cube:cases', preset.ids)
    writeChoice('f2l-cube:order', 'slow')
  }
  if (preset?.kind === 'cross-goal') setPlanHandoff({ trainer: 'cross-goal', pairs: preset.pairs })
  navigate({ section: 'train', detail: drill.trainer })
}

function DrillCard({ drill, attempts, since }: { drill: PlanDrill; attempts: TrainerAttempt[]; since: number }) {
  const [starting, setStarting] = useState(false)
  const trainer = trainerById(drill.trainer)
  const progress = drillProgress(drill, attempts, since)
  const shown = drill.shows ?? presetCaseIds(drill).map((id) => ({ id, note: undefined }))
  const records = useMemo(() => caseRecords(shown.map(({ id }) => id), []), [drill.id])
  const start = () => {
    setStarting(true)
    void launch(drill).catch(() => navigate({ section: 'train', detail: drill.trainer }))
  }
  return (
    <article className={cx(card, css({ p: { base: '5', md: '6' }, display: 'flex', flexDirection: 'column', gap: '4' }))}>
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '1' })}>
        <span className={css({ display: 'flex', alignItems: 'center', gap: '4' })}>{trainer && <Face stickers={trainer.face} size={52} />}<h3 className={css({ fontSize: 'lg', lineHeight: '1.2', fontWeight: 'bold' })}>{drill.title}</h3></span>
        <p className={css({ fontSize: 'sm', color: 'inkVariant', lineHeight: '1.5' })}>{drill.problem}</p>
      </div>
      <ol className={css({ display: 'flex', flexDirection: 'column', gap: '1', pl: '5', fontSize: 'sm', lineHeight: '1.6', listStyleType: 'decimal' })}>
        {drill.steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
      {drill.counts && <p className={css({ fontSize: 'sm', lineHeight: '1.5', fontWeight: 'semibold' })}>{drill.counts}</p>}
      {shown.length > 0 && (
        <ul aria-label="Cases in this drill" className={css({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gap: '3', listStyle: 'none', p: '0', m: '0' }, drill.shows && { gridTemplateColumns: { base: '1fr', sm: 'repeat(2, minmax(0, 1fr))' } })}>
          {shown.map(({ id, note }) => {
            const clean = progress?.cleanCases.has(id) ?? false
            const record = records.get(id)
            const title = note ?? (record && hasOwnName(record.name) ? caseTitle(record.name) : '')
            return (
              <li key={id} className={css({ display: 'flex', flexDirection: note ? 'row' : 'column', alignItems: 'center', gap: note ? '3' : '1.5', p: '2', borderRadius: 'control', textAlign: note ? 'left' : 'center', fontSize: 'xs', lineHeight: '1.3', fontWeight: 'semibold', bg: clean ? 'go' : 'surface', color: clean ? 'body' : 'ink' })}>
                <CasePicture record={record} size={72} silent={Boolean(title) && !note} />
                {(title || clean) && <span>{title}{clean && <span className={css({ srOnly: true })}>, solved clean today</span>}</span>}
              </li>
            )
          })}
        </ul>
      )}
      <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3', mt: 'auto' })}>
        <button type="button" className={secondaryButton} disabled={starting} onClick={start}>Start in {trainer?.name ?? 'trainer'}</button>
        {progress && (
          <span className={cx(mono, css({ fontSize: 'sm', color: progress.clean ? 'ink' : 'inkVariant' }))}>
            {progress.reps ? `${progress.clean} clean of ${progress.reps} today` : 'Not started today'}
          </span>
        )}
      </div>
    </article>
  )
}

function BackLink() {
  return <a href={routeHref({ section: 'train' })} className={css({ display: 'inline-flex', alignItems: 'center', alignSelf: 'flex-start', minH: '44px', fontSize: 'sm', fontWeight: 'semibold', textDecoration: 'underline', textUnderlineOffset: '4px' })}>All training</a>
}

export function PlanPage() {
  const [attempts, setAttempts] = useState<TrainerAttempt[]>([])
  const [measured, setMeasured] = useState<boolean>()
  const since = startOfToday()
  useEffect(() => {
    void repositories.solves.all().then((solves) => setMeasured(solves.length > 0)).catch(() => setMeasured(false))
    void repositories.attempts.all().then(setAttempts).catch(() => undefined)
  }, [])
  return (
    <div className={pageFrame}>
      <PageHeader title="Your plan" description={`${measured === undefined ? '' : measured ? 'Written from your 1000 solves up to 20 November 2026. ' : "Written from one solver's 1000 solves, not yours. Coach picks from your own once you have some. "}Each drill opens its trainer already set, and the cube counts the reps.`} back={<BackLink />} />
      {PLAN.map((group) => (
        <Section key={group.id} id={`plan-${group.id}`} title={group.title} description={group.problem}>
          <div className={css({ display: 'grid', gap: '3', gridTemplateColumns: { base: '1fr', md: 'repeat(2, minmax(0, 1fr))' } })}>
            {group.drills.map((drill) => <DrillCard key={drill.id} drill={drill} attempts={attempts} since={since} />)}
          </div>
        </Section>
      ))}
      <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3' })}>
        <span className={css({ fontSize: 'sm', color: 'inkVariant' })}>Finish with twelve normal timed solves.</span>
        <a href={routeHref({ section: 'solve' })} className={secondaryButton}>Open Solve</a>
      </div>
    </div>
  )
}
