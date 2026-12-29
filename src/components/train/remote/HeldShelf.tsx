import { css } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import { isHeld, type HeldCase, type HeldResult } from '../../../coaching/heldDrill'
import type { Filtered } from '../../../domain/resultFilter'
import { CasePicture } from '../../ui/CaseTag'
import { Sheet } from '../../ui/Sheet'
import { seconds } from '../cases/hooks'
import { plain } from './look'
import { PairsWays } from './PairsShelf'
import { ResultList, mean } from './ResultList'
import { WhatToPractise } from './WhatToPractise'

const read = (result: HeldResult): Filtered => ({ at: result.at, ms: result.ms, isMissed: !result.success })
/** What was tried with the way on the screen shows nothing yet. */
const sums = (found: HeldResult[]): Array<[string, string | undefined]> => {
  const alone = found.filter(({ isHelped }) => !isHelped)
  return [
    ['Held still', `${alone.filter(isHeld).length} of ${alone.length}`],
    ['Time held still', seconds(mean(alone.filter(isHeld).map(({ ms }) => ms)))],
    ['Look before it', seconds(mean(alone.filter(isHeld).map(({ lookMs }) => lookMs)))]
  ]
}

function whatTheyAre(cases: HeldCase[]) {
  const own = cases.filter(({ isFromSolves }) => isFromSolves).length
  if (!own) return 'Plain inserts in all four slots. Once you have solved with this cube, the pairs you turn the whole cube round for come first.'
  return `${own === cases.length ? 'These are' : `The first ${own} are`} pairs you turned the whole cube round for in your solves, the dearest first, in the slot where they lay in your hands.${own === cases.length ? '' : ' The others are plain inserts.'}`
}

export function HeldShelf({ results, cases, onRemove, onClose }: { results: HeldResult[]; cases: HeldCase[]; onRemove: (id: string) => void; onClose: () => void }) {
  const line = (result: HeldResult) => {
    const record = cases.find((entry) => entry.record.id === result.caseId)?.record
    const words = !result.success ? 'Left' : isHeld(result) ? 'Held still' : 'Turned round'
    return { title: <span className={css({ display: 'inline-flex', alignItems: 'center', gap: '3', mr: '3' })}>{record && <CasePicture record={record} size={40} silent />}{words}</span>, detail: `${result.isHelped ? 'with the way beside it, ' : ''}look ${seconds(result.lookMs)}` }
  }
  return (
    <Sheet label="Practice" isBlack onClose={onClose}>
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
        <WhatToPractise now="pairs" onStay={onClose} />
        <PairsWays isHeld onStay={onClose} />
      </div>
      <section aria-label="Results"><ResultList results={results} nouns={['pair', 'pairs']} read={read} sums={sums} line={line} onRemove={onRemove} /></section>
      <section aria-label="With the cube" className={css({ fontSize: 'sm', lineHeight: '1.5', color: 'onBodyDim' })}>
        <p>{whatTheyAre(cases)}</p>
        <p>Leaning the cube is fine, and so is a look at its back. Turning a side with another side in front counts as turned round.</p>
        <p>Any side four times: next. Four times back: again. Tap the cube to see a way.</p>
      </section>
      <a href={routeHref({ section: 'train', detail: 'more' })} className={plain}>Other trainers</a>
    </Sheet>
  )
}
