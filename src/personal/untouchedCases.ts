import { cmllCases, collCases, eollCases } from '../domain/algorithmCatalogue'
import { f2lCatalogue } from '../domain/f2lCatalogue'
import type { AlgorithmRecord } from '../domain/models'
import { defaultAlgorithms } from '../domain/training'
import { CUBEDEX_SETS_NEW_TO_THIS_APP } from '../domain/cubedex/defaultAlgs'
import { cubedexRecords } from '../components/train/cases/catalogue'
import { repositories } from '../storage/database'

/** The app stores its own cases by itself. One that is still as the app made it holds nothing of the solver, so a backup may fill it in. */
export async function untouchedCases() {
  const own = new Map([
    ...[...defaultAlgorithms, ...eollCases, ...collCases, ...cmllCases, ...CUBEDEX_SETS_NEW_TO_THIS_APP.flatMap((set) => cubedexRecords(set))].map(({ id, algorithm }): [string, string] => [id, algorithm]),
    ...f2lCatalogue.map((entry): [string, string] => [`f2l-${entry.slot.toLowerCase()}-${entry.caseNumber}`, entry.algorithm])
  ])
  const practised = new Set((await repositories.attempts.all()).flatMap(({ caseId, algorithmVariantId }) => [caseId, algorithmVariantId]))
  return (record: AlgorithmRecord) => !record.mastery && !practised.has(record.id) && own.get(record.id) === record.algorithm
}
