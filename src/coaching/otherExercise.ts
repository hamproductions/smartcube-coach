import { useEffect } from 'react'
import { navigate } from '../app/route'
import { repositories } from '../storage/database'
import { OTHER_EXERCISE, type Habit, type OtherExercise, type Weeks } from './weeks'

export const readOtherExercise = async () => ((await repositories.settings.get(OTHER_EXERCISE))?.value ?? {}) as OtherExercise

type Known = NonNullable<OtherExercise[Habit]>
let last: Promise<unknown> = Promise.resolve()

/** One after the other, because all habits share a record. */
function change(habit: Habit, next: (known: Known) => Known) {
  const done = last.then(async () => {
    const all = await readOtherExercise()
    const known = all[habit]
    await repositories.settings.put({ key: OTHER_EXERCISE, value: { ...all, [habit]: next({ ...known, opened: Array.isArray(known?.opened) ? known.opened : [] }) } })
  })
  last = done.catch(() => undefined)
  return done
}

/** Opens the exercise that takes the place of a drill, and notes the day, so that it is judged like a drill. */
export async function openOtherExercise(habit: Habit, trainer: string) {
  await change(habit, (known) => ({ ...known, opened: [...known.opened, Date.now()] })).catch(() => undefined)
  navigate({ section: 'train', detail: trainer })
}

/** Writes down once what came of another exercise. */
export function useOtherVerdicts(weeks: Weeks[]) {
  useEffect(() => {
    void (async () => {
      for (const { kind, verdict } of weeks) if (verdict) await change(kind, (known) => (known.verdict && known.verdict.at > Math.max(0, ...known.opened) ? known : { ...known, verdict }))
    })().catch(() => undefined)
  }, [weeks])
}
