import type { SolveRecord } from '../domain/models'
import { readForm, type Form } from './form'

export type Lever = 'pauses' | 'turns' | 'pace'
type Target = { seconds: number; pauseMs: number; turns: number; pace: number }

/**
 * Each step is one combination that adds up to its time (turns / pace + pauses), laid between the
 * solver's level in November 2026 and sub-10. See docs/coaching/acubemy-1000-2026-11-20.md, section 3.
 */
const START: Target = { seconds: 23, pauseMs: 9500, turns: 78, pace: 5.8 }
const STEPS: Target[] = [
  { seconds: 20, pauseMs: 7500, turns: 75, pace: 6 },
  { seconds: 17, pauseMs: 5900, turns: 70, pace: 6.3 },
  { seconds: 15, pauseMs: 5000, turns: 66, pace: 6.6 },
  { seconds: 12, pauseMs: 3250, turns: 62, pace: 7.1 },
  { seconds: 10, pauseMs: 2000, turns: 60, pace: 7.5 }
]
const PARTS = 5

export type RoadStep = { seconds: number; state: 'done' | 'now' | 'ahead' }
export type RoadCheck = { lever: Lever; done: boolean; filled: number; parts: number; costMs: number }
export type Road = { form: Form; steps: RoadStep[]; checks: RoadCheck[]; lever?: Lever; arrived: boolean; /** What the next step asks for. */ target?: Target }

const share = (from: number, now: number, target: number) => Math.min(1, Math.max(0, (from - now) / (from - target)))

export function readRoad(solves: SolveRecord[]): Road | undefined {
  const form = readForm(solves)
  if (!form) return undefined
  const index = STEPS.findIndex((step) => form.seconds >= step.seconds)
  const steps = STEPS.map((step, position): RoadStep => ({ seconds: step.seconds, state: index < 0 || position < index ? 'done' : position === index ? 'now' : 'ahead' }))
  if (index < 0) return { form, steps, checks: [], arrived: true }
  const target = STEPS[index]
  const from = STEPS[index - 1] ?? START
  const check = (lever: Lever, done: boolean, part: number, costMs: number): RoadCheck => ({ lever, done, filled: done ? PARTS : Math.min(PARTS - 1, Math.floor(part * PARTS)), parts: PARTS, costMs: Math.max(0, costMs) })
  const checks = [
    check('pauses', form.pauseMs <= target.pauseMs, share(from.pauseMs, form.pauseMs, target.pauseMs), form.pauseMs - target.pauseMs),
    check('turns', form.turns <= target.turns, share(from.turns, form.turns, target.turns), ((form.turns - target.turns) / form.pace) * 1000),
    check('pace', form.pace >= target.pace, share(-from.pace, -form.pace, -target.pace), target.turns * (1 / form.pace - 1 / target.pace) * 1000)
  ]
  const open = checks.filter((entry) => !entry.done).sort((left, right) => right.costMs - left.costMs)
  return { form, steps, checks, lever: open[0]?.lever, arrived: false, target }
}
