import { useEffect } from 'react'
import { navigate } from '../app/route'
import { repositories } from '../storage/database'
import { OTHER_EXERCISE, type Habit, type OtherExercise, type Weeks } from './weeks'

export const readOtherExercise = async () => ((await repositories.settings.get(OTHER_EXERCISE))?.value ?? {}) as OtherExercise

async function change(habit: Habit, next: (known: NonNullable<OtherExercise[Habit]>) => NonNullable<OtherExercise[Habit]>) {
  const all = await readOtherExercise()
  await repositories.settings.put({ key: OTHER_EXERCISE, value: { ...all, [habit]: next(all[habit] ?? { opened: [] }) } })
}

/** Opens the exercise that takes the place of a drill, and notes the day, so that it is judged like a drill. */
export async function openOtherExercise(habit: Habit, trainer: string) {
  await change(habit, (known) => ({ ...known, opened: [...known.opened, Date.now()] })).catch(() => undefined)
  navigate({ section: 'train', detail: trainer })
}

/** Writes down what came of another exercise, one after the other because they share a record. */
export function useOtherVerdicts(weeks: Weeks[]) {
  useEffect(() => {
    void (async () => {
      for (const { kind, verdict } of weeks) if (verdict) await change(kind, (known) => ({ ...known, verdict }))
    })().catch(() => undefined)
  }, [weeks])
}
