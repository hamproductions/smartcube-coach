import { useEffect } from 'react'
import { navigate } from '../app/route'
import { repositories } from '../storage/database'
import { OTHER_EXERCISE, isHabit, otherSince, type Habit, type OtherExercise, type Weeks } from './weeks'

/** Only what can be understood: a damaged backup or another version of the app must not keep a page from opening. */
export async function readOtherExercise(): Promise<OtherExercise> {
  const stored = (await repositories.settings.get(OTHER_EXERCISE))?.value
  if (!stored || typeof stored !== 'object') return {}
  return Object.fromEntries(Object.entries(stored as OtherExercise).flatMap(([habit, entry]) => {
    if (!isHabit(habit) || !entry || typeof entry !== 'object') return []
    const { opened, verdict } = entry
    const since = otherSince(habit)
    const isWhole = verdict && verdict.at > since && typeof verdict.text === 'string' && typeof verdict.at === 'number'
    return [[habit, { opened: Array.isArray(opened) ? opened.filter((at) => typeof at === 'number' && at > since) : [], ...(isWhole ? { verdict } : {}) }]]
  }))
}

type Known = NonNullable<OtherExercise[Habit]>
let last: Promise<unknown> = Promise.resolve()

/** One after the other, because all habits share a record. */
function change(habit: Habit, next: (known: Known) => Known) {
  const done = last.then(async () => {
    const all = await readOtherExercise()
    await repositories.settings.put({ key: OTHER_EXERCISE, value: { ...all, [habit]: next(all[habit] ?? { opened: [] }) } })
  })
  last = done.catch(() => undefined)
  return done
}

/** Opens the exercise that takes the place of a drill, and notes the day, so that it is judged like a drill. */
export async function openOtherExercise(habit: Habit, trainer: string) {
  await change(habit, (known) => ({ ...known, opened: [...known.opened, Date.now()] })).catch(() => undefined)
  navigate({ section: 'train', detail: trainer, item: habit === 'first' ? 'pair' : habit === 'cross' ? 'alone' : trainer === 'cases' ? 'PLL' : trainer === 'f2l-cube' ? 'covered' : undefined })
}

/** Writes down once what came of another exercise. */
export function useOtherVerdicts(weeks: Weeks[]) {
  useEffect(() => {
    void (async () => {
      for (const { kind, verdict } of weeks) if (verdict) await change(kind, (known) => (known.verdict && known.verdict.at > Math.max(0, ...known.opened) ? known : { ...known, verdict }))
    })().catch(() => undefined)
  }, [weeks])
}
