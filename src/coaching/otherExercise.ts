import { navigate } from '../app/route'
import { repositories } from '../storage/database'
import { OTHER_EXERCISE, type Habit, type OtherExercise } from './weeks'

export const readOtherExercise = async () => ((await repositories.settings.get(OTHER_EXERCISE))?.value ?? {}) as OtherExercise

/** Opens the exercise that takes the place of a drill, and notes the day, so that it is judged like a drill. */
export async function openOtherExercise(habit: Habit, trainer: string) {
  const opened = await readOtherExercise().catch((): OtherExercise => ({}))
  await repositories.settings.put({ key: OTHER_EXERCISE, value: { ...opened, [habit]: [...(opened[habit] ?? []), Date.now()] } }).catch(() => undefined)
  navigate({ section: 'train', detail: trainer })
}
