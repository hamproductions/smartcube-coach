import type { AlgorithmRecord, KeyValueRecord, SmartCubeCoachBackup, SolveRecord, StageRecord, TrainerAttempt } from '../domain/models'
import { OTHER_EXERCISE, type OtherVerdict } from '../coaching/weeks'
import { localDay } from '../domain/localDay'
import { localStorageCollection } from '../personal-sync/browser'
import type { Collection, Decision, Json } from '../personal-sync'
import { getDatabase, repositories, solveCache, stageCache } from '../storage/database'

type Recording = Pick<SolveRecord, 'gyro' | 'gyroReference'>
type SyncedSolve = { solve: Omit<SolveRecord, 'gyro' | 'gyroReference'>; stages: StageRecord[] }
type Entries = Array<[string, Json]>

const MINUTE = 60_000
/** A session that is running belongs to the device it runs on. */
const ONLY_HERE = new Set(['coach.run', 'coach.drill'])
const SETTING_NAMES: Record<string, string> = {
  preferences: 'Settings', 'ao1k-settings': 'Cube look', 'coach.done': 'Last finished session', 'coach.round.drill': 'Last drill', 'coach.other': 'Other exercises', 'solve.kind.no': 'Solves kept as they are', 'coach.history.ids': 'Imported solves',
  'coach.voice': 'Spoken coaching', 'practice.crossF2l.attempts': 'Cross practice', 'practice.crossF2l.goal': 'Cross goal',
  'trainer-cases': 'Case trainer', 'trainer-time-attack': 'Time attack', 'bld-config': 'Blindfold letters', 'ao1k-notimer-checklist': 'Solve checklist'
}

const byId = (left: StageRecord, right: StageRecord) => (left.id < right.id ? -1 : 1)

export function toSyncedSolve(record: SolveRecord, stages: StageRecord[]): SyncedSolve {
  const { gyro: _gyro, gyroReference: _reference, ...solve } = record
  return { solve, stages: [...stages].sort(byId) }
}

export const toRecording = ({ gyro, gyroReference }: SolveRecord): Recording | undefined => (gyro ? { gyro, gyroReference } : undefined)

function stagesBySolve(stages: StageRecord[]) {
  const grouped = new Map<string, StageRecord[]>()
  for (const stage of stages) grouped.set(stage.solveId, [...(grouped.get(stage.solveId) ?? []), stage])
  return grouped
}

function solveEntries(solves: SolveRecord[], stages: StageRecord[]): Entries {
  const grouped = stagesBySolve(stages)
  return solves.map((solve) => [solve.id, toSyncedSolve(solve, grouped.get(solve.id) ?? [])])
}

const recordingEntries = (solves: SolveRecord[]): Entries =>
  solves.flatMap((solve): Entries => { const recording = toRecording(solve); return recording ? [[solve.id, recording]] : [] })

/** `startedAt` of a drill counts from when the page was opened, so only `recordedAt` says when it was. */
const drillTitle = ({ recordedAt }: TrainerAttempt) => (recordedAt === undefined ? 'Drill, day unknown' : `Drill, ${localDay(recordedAt)}`)

const solves: Collection = {
  keepBase: false,
  ids: async () => (await repositories.solves.all()).map((solve) => solve.id),
  entries: async () => solveEntries(await repositories.solves.all(), await repositories.stages.all()),
  async read(id) {
    const solve = await repositories.solves.get(id)
    return solve && toSyncedSolve(solve, await repositories.stages.forSolve(id))
  },
  async replace(id, decide) {
    const transaction = (await getDatabase()).transaction(['solves', 'stages'], 'readwrite')
    const [solveStore, stageStore] = [transaction.objectStore('solves'), transaction.objectStore('stages')]
    const current = await solveStore.get(id)
    const before = await stageStore.index('by-solve').getAll(id)
    const decision = decide(current && toSyncedSolve(current, before))
    if (!decision) return transaction.done
    const next = 'write' in decision ? decision.write as SyncedSolve : undefined
    const kept = new Set(next?.stages.map((stage) => stage.id))
    const dropped = before.filter((stage) => !kept.has(stage.id))
    for (const stage of dropped) void stageStore.delete(stage.id)
    const record: SolveRecord | undefined = next && { ...next.solve, ...(current && toRecording(current)) }
    if (record) void solveStore.put(record)
    else void solveStore.delete(id)
    for (const stage of next?.stages ?? []) void stageStore.put(stage)
    await transaction.done
    if (record) solveCache.put([record])
    else solveCache.remove(id)
    for (const stage of dropped) stageCache.remove(stage.id)
    if (next?.stages.length) stageCache.put(next.stages)
  },
  title(_id, content) {
    const { solve } = content as SyncedSolve
    return `Solve ${((solve.endedAt - solve.startedAt) / 1000).toFixed(2)} s, ${localDay(solve.startedAt)}`
  }
}

const recordings: Collection = {
  partOf: 'solves',
  keepBase: false,
  ids: async () => (await repositories.solves.all()).filter((solve) => solve.gyro).map((solve) => solve.id),
  entries: async () => recordingEntries(await repositories.solves.all()),
  async read(id) {
    const solve = await repositories.solves.get(id)
    return solve && toRecording(solve)
  },
  async replace(id, decide) {
    const transaction = (await getDatabase()).transaction('solves', 'readwrite')
    const solve = await transaction.store.get(id)
    const decision = decide(solve && toRecording(solve))
    if (!decision || (!solve && 'remove' in decision)) return transaction.done
    if (!solve) {
      await transaction.done
      return 'not yet'
    }
    const { gyro: _gyro, gyroReference: _reference, ...rest } = solve
    const record: SolveRecord = 'write' in decision ? { ...rest, ...(decision.write as Recording) } : rest
    void transaction.store.put(record)
    await transaction.done
    solveCache.put([record])
  }
}

type PlainStore = 'attempts' | 'algorithms' | 'studies' | 'revisions' | 'sessions' | 'settings'

function plain(name: PlainStore, options: Partial<Collection> = {}, includes: (id: string) => boolean = () => true): Collection {
  const idOf = (record: unknown) => (record as { id?: string; key?: string }).id ?? (record as KeyValueRecord).key
  const everything = async (): Promise<Entries> =>
    (await repositories[name].all()).map((record): [string, Json] => [idOf(record), record]).filter(([id]) => includes(id))
  return {
    ids: async () => (await everything()).map(([id]) => id),
    entries: everything,
    read: async (id) => (includes(id) ? repositories[name].get(id) : undefined),
    async replace(id, decide): Promise<void> {
      if (!includes(id)) return
      const transaction = (await getDatabase()).transaction(name, 'readwrite')
      const decision: Decision = decide(await transaction.store.get(id))
      if (decision && 'write' in decision) void transaction.store.put(decision.write as never)
      else if (decision) void transaction.store.delete(id)
      await transaction.done
    },
    ...options
  }
}

/** Built-in cases start with mastery 0 and are due at once, so a later date alone does not mean that a case was practised. */
export function practisedCase(_base: Json, mine: Json, theirs: Json) {
  const [here, there] = [mine as AlgorithmRecord, theirs as AlgorithmRecord]
  if (!here.mastery !== !there.mastery) return here.mastery ? mine : theirs
  const isLater = here.dueAt >= there.dueAt
  return isLater === Boolean(here.mastery) ? mine : theirs
}

/** What came of an exercise is one statement, so it is taken from one device as a whole. */
export const laterVerdict = (_base: Json, mine: Json, theirs: Json) => (((theirs as OtherVerdict | null)?.at ?? 0) > ((mine as OtherVerdict | null)?.at ?? 0) ? theirs : mine)

export const isSyncedSetting = (key: string) => !ONLY_HERE.has(key)

/** Everything that cannot be worked out again. Solves come first, because recordings belong to them. */
export const collections = {
  solves,
  attempts: plain('attempts', { keepBase: false, title: (_id, content) => drillTitle(content as TrainerAttempt) }),
  sessions: plain('sessions', { rule: () => (path) => (path[0] === 'createdAt' ? 'min' : undefined), title: (_id, content) => (content as { name: string }).name }),
  algorithms: plain('algorithms', { keepBase: false, live: false, rule: () => (path) => (path.length ? undefined : practisedCase), title: (_id, content) => (content as AlgorithmRecord).name }),
  studies: plain('studies', { title: (_id, content) => (content as { solver?: string }).solver }),
  revisions: plain('revisions', { keepBase: false }),
  settings: plain('settings', {
    live: false, every: 10 * MINUTE,
    rule: (key) => (key === 'coach.history.ids' || key === 'solve.kind.no' ? (path) => (path[0] === 'value' ? 'set' : undefined)
      : key === OTHER_EXERCISE ? (path) => (path[2] === 'opened' ? 'set' : path[2] === 'verdict' ? laterVerdict : undefined) : undefined),
    title: (key) => SETTING_NAMES[key] ?? key
  }, isSyncedSetting),
  choices: localStorageCollection({ mark: 'smartcube-coach:choices', includes: (key) => /^(pacer:|bld:|lookahead:|f2l-cube:|free-pair:|sheet:|smartcube-coach:cube-mac:)/.test(key) }),
  recordings
} satisfies Record<string, Collection>

export function fromBackup(backup: SmartCubeCoachBackup, choices: Entries = []): Array<[keyof typeof collections, Entries]> {
  const keyed = (records: Array<{ id: string }>): Entries => records.map((record) => [record.id, record])
  return [
    ['solves', solveEntries(backup.solves, backup.stages)],
    // Before the attempts: a case with attempts counts as practised here, so a backup that was cut off between the two could not be finished.
    ['algorithms', keyed(backup.algorithms)],
    ['attempts', keyed(backup.attempts)],
    ['sessions', keyed(backup.sessions ?? [])],
    ['studies', keyed(backup.studies)],
    ['revisions', keyed(backup.revisions)],
    ['settings', backup.settings.filter(({ key }) => isSyncedSetting(key)).map((record): [string, Json] => [record.key, record])],
    ['choices', choices],
    ['recordings', recordingEntries(backup.solves)]
  ]
}
