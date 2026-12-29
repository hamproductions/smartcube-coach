import { useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import type { AlgorithmRecord } from '../../../domain/models'
import type { LearningStateFilter } from '../../../domain/training'
import { cubedexCaseCount } from '../../../domain/cubedex/defaultAlgs'
import { CASE_SETS, LEARNING_FILTERS, filterSetSubset, isCubedexExtraSet, learningCounts, matchesSet, narrowCases, subsetsForSet, type CaseSet } from '../cases/catalogue'
import type { ArtStyle } from '../../../domain/caseArt'
import { subsetTitle } from '../../../domain/caseTitle'
import { CasePreview } from '../../ui/CasePreview'
import { useCaseLibrary, useRemembered } from '../cases/hooks'
import { ManageCases } from '../cases/ManageCases'
import { ReviewTable } from '../cases/ReviewTable'
import { SetupSteps, type SetupStep, type StepDefinition, type StepOption } from '../cases/SetupSteps'
import { Notice } from '../cases/ui'

type Saved = { set: CaseSet; subset: string; learning: LearningStateFilter; chosen: boolean }

const DEFAULTS: Saved = { set: 'PLL', subset: 'All', learning: 'All', chosen: false }

/** ZBLL groups share their corners, OLLCP groups their OLL, so one case drawn that way stands for the group. */
const GROUP_STYLE: Partial<Record<CaseSet, ArtStyle>> = { ZBLL: 'corners', OLLCP: 'orientation', COLL: 'orientation', CMLL: 'orientation', ZBLS: 'pair' }

function subsetOption(set: CaseSet, value: string, records: AlgorithmRecord[]): StepOption {
  if (value === 'All') return { value, label: 'All subsets', count: records.length }
  const style = GROUP_STYLE[set]
  const label = subsetTitle(value)
  const [first] = records
  if (!style || !first) return { value, label: label || set, count: records.length }
  return {
    value, label, count: records.length,
    spoken: label ? undefined : `${set} group, ${first.algorithm}, ${records.length} cases`,
    picture: <CasePreview setup={first.setup} set={first.set} slot={first.orientations[0]} style={style} size={72} label={label || `${set} group`} />
  }
}

/** Keeping the list of cases, and how each one went. */
export function CaseListTrainer() {
  const [saved, remember, savedReady] = useRemembered<Saved>('trainer-case-list', DEFAULTS)
  const library = useCaseLibrary(savedReady ? saved.set : undefined)
  const [stepOverride, setStepOverride] = useState<SetupStep>()

  const { set, subset, learning } = saved
  const step: SetupStep = stepOverride ?? (saved.chosen ? 'ready' : 'set')
  const { inSet, inSubset, cases } = useMemo(() => narrowCases(set, library.algorithms, subset, learning), [set, library.algorithms, subset, learning])
  const subsets = subsetsForSet(set, inSet)
  const counts = learningCounts(inSubset)

  const setCounts = (value: CaseSet) => {
    const count = library.algorithms.filter((record) => matchesSet(record, value)).length
    if (isCubedexExtraSet(value)) return count || cubedexCaseCount(value)
    return value === 'F2L' && count < 10 ? undefined : count
  }

  const steps: StepDefinition[] = [
    { id: 'set', label: 'Set', title: 'Choose a set', value: set, options: CASE_SETS.map((value) => ({ value, count: setCounts(value) })) },
    ...(subsets.length > 1 ? [{ id: 'subset' as const, label: 'Subset', title: 'Choose a subset', value: subset, options: ['All', ...subsets].map((value) => subsetOption(set, value, filterSetSubset(set, inSet, value))) }] : []),
    { id: 'learning', label: 'Cases', title: 'Choose which cases', value: learning, options: LEARNING_FILTERS.map((value) => ({ value, label: value === 'All' ? 'All' : value === 'Unlearned' ? 'New' : value, count: counts[value] })) }
  ]

  const choose = (id: StepDefinition['id'], value: string) => {
    if (id === 'set') {
      remember({ set: value as CaseSet, subset: 'All', learning: 'All' })
      const nextSubsets = subsetsForSet(value as CaseSet, library.algorithms.filter((record) => matchesSet(record, value as CaseSet)))
      setStepOverride(nextSubsets.length > 1 ? 'subset' : 'learning')
      return
    }
    if (id === 'subset') {
      remember({ subset: value, learning: 'All' })
      setStepOverride('learning')
      return
    }
    remember({ learning: value as LearningStateFilter, chosen: true })
    setStepOverride('ready')
  }

  if (library.error && !library.loaded) {
    return <Notice tone="error">Your saved solves could not be opened: {library.error}. Cases cannot load and attempts will not be saved. Close other tabs of this app and reload.</Notice>
  }

  if (!library.loaded || !savedReady) {
    return <Notice>Loading your cases.</Notice>
  }

  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '6' })}>
      {library.error && <Notice tone="error">{library.error}. Choose another set or reload the page.</Notice>}
      <SetupSteps steps={steps} step={step} onStep={setStepOverride} onChoose={choose}>
        <section aria-label="Ready" className={css({ display: 'flex', flexDirection: 'column', gap: '5' })}>
          {library.building === set ? (
            <Notice>Preparing the {set} cases. This takes a few seconds the first time.</Notice>
          ) : cases.length === 0 ? (
            <Notice>No {learning === 'All' ? '' : `${learning.toLowerCase()} `}cases in {set}{subset === 'All' ? '' : ` ${subsetTitle(subset) || 'in this group'}`}. Pick another learning state above.</Notice>
          ) : null}
          <ReviewTable records={cases} attempts={library.attempts} />
          <ManageCases set={set} cases={cases} onSave={library.saveAlgorithms} />
        </section>
      </SetupSteps>
    </div>
  )
}
