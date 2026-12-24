import { css } from 'styled-system/css'
import type { Block } from '../../coaching/compose'
import type { AlgorithmRecord } from '../../domain/models'
import { caseLabel, sentence } from '../../coaching/caseNames'
import type { BoardEntry, PracticeDay } from '../../coaching/today'
import { RUNGS, RUNG_NEED, RUNG_OF, type SkillProgress } from '../../coaching/skills'
import { bluetoothSource } from '../../device/sources'
import { useCubeConnection } from '../../device/CubeConnection'
import { supportsWebBluetooth } from '../../device/webBluetooth'
import { CasePreview } from '../ui/CasePreview'

export const NO_BLUETOOTH = 'This browser cannot talk to a smart cube. Use Chrome or Edge on a computer or Android.'

export function useConnectCube() {
  const link = useCubeConnection()
  const connect = async () => {
    if (link.handle) return true
    try {
      return Boolean(await link.connect(bluetoothSource({ requestInitialState: true })))
    } catch (reason) {
      link.setStatus(reason instanceof Error ? reason.message : 'Could not connect to a cube')
      return false
    }
  }
  return { connected: Boolean(link.handle), connecting: link.connecting, supported: supportsWebBluetooth(), status: link.status, connect }
}

export function PracticeWeek({ days }: { days: PracticeDay[] }) {
  return (
    <ol aria-label="Last seven days" className={css({ display: 'flex', gap: '3', listStyle: 'none', p: '0', m: '0' })}>
      {days.map((day) => (
        <li key={day.at} className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2', fontSize: 'xs', color: day.today ? 'ink' : 'inkVariant' })}>
          <span
            title={day.done ? 'Practised' : day.today ? 'Not yet today' : 'No practice'}
            className={css({ w: '8', h: '8', borderRadius: 'control', borderWidth: '1px', borderColor: day.done ? 'green' : day.today ? 'outline' : 'floating', bg: day.done ? 'green' : 'transparent' })}
          />
          {day.label}
        </li>
      ))}
    </ol>
  )
}

export function CasePicture({ record, size = 72 }: { record: AlgorithmRecord | undefined; size?: number }) {
  if (!record) return <span style={{ width: size, height: size }} />
  return <span className={css({ flexShrink: '0', display: 'block' })}><CasePreview setup={record.setup} set={record.set} size={size} /></span>
}

function FlowChain({ pairs }: { pairs: number }) {
  const nodes = pairs + 1
  return (
    <svg viewBox={`0 0 ${nodes * 26 - 2} 24`} width={nodes * 26 - 2} height={24} aria-hidden className={css({ color: 'green', flexShrink: '0' })}>
      {nodes > 1 && <path d={`M12 12H${(nodes - 1) * 26 + 12}`} stroke="currentColor" strokeWidth="2" />}
      <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="currentColor" />
      {Array.from({ length: pairs }, (_, index) => <circle key={index} cx={(index + 1) * 26 + 12} cy={12} r={7} fill="currentColor" />)}
    </svg>
  )
}

export function BlockRow({ block, records, done }: { block: Block; records?: Map<string, AlgorithmRecord>; done?: number }) {
  const count = done === undefined || done === 0 ? (block.kind === 'solves' ? '' : `${block.reps} times`) : done >= block.reps ? 'Done' : `${done} of ${block.reps} done`
  return (
    <li className={css({ display: 'grid', gridTemplateColumns: { base: '1fr', md: '15rem minmax(0, 1fr) auto' }, alignItems: 'center', columnGap: '6', rowGap: '3', py: '5', borderTopWidth: '1px', borderColor: 'floating', opacity: done !== undefined && done >= block.reps ? '0.5' : '1' })}>
      <span className={css({ display: 'flex', alignItems: 'center', gap: '3', minH: '8' })}>
        {block.kind === 'skill' && <FlowChain pairs={block.rung.pairs} />}
        {block.kind === 'cases' && [...new Set(block.caseIds)].map((id) => <CasePicture key={id} record={records?.get(id)} size={64} />)}
        {block.kind === 'solves' && <span className={css({ fontFamily: 'mono', fontSize: '2xl', color: 'green' })}>{block.reps}×</span>}
      </span>
      <span className={css({ display: 'flex', flexDirection: 'column', gap: '1', minW: '0' })}>
        <strong className={css({ fontSize: 'md', fontWeight: 'semibold' })}>{block.title}</strong>
        <span className={css({ fontSize: 'sm', lineHeight: '1.5', color: 'inkVariant', maxW: '60ch' })}>{block.why}</span>
      </span>
      <span className={css({ fontSize: 'sm', color: 'inkVariant', whiteSpace: 'nowrap' })}>{count}</span>
    </li>
  )
}

export function Ladder({ progress, title }: { progress: SkillProgress; title: string }) {
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '3', minW: '0' })}>
      <h3 className={css({ fontSize: 'sm', fontWeight: 'semibold' })}>{title}</h3>
      <ol className={css({ listStyle: 'none', p: '0', m: '0', display: 'flex', flexDirection: 'column' })}>
        {RUNGS[progress.skill].map((rung, index) => {
          const done = progress.finished || index < progress.index
          const now = !progress.finished && index === progress.index
          return (
            <li key={rung.id} aria-current={now ? 'step' : undefined} className={css({ display: 'flex', gap: '3', minH: '12' })}>
              <span className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', w: '4', flexShrink: '0' })}>
                <span className={css({ mt: '1', w: '3', h: '3', flexShrink: '0', borderRadius: 'pill', borderWidth: '2px', borderColor: done || now ? 'green' : 'floating', bg: done ? 'green' : 'transparent' })} />
                {index < RUNGS[progress.skill].length - 1 && <span className={css({ flex: '1', w: '2px', bg: done ? 'green' : 'floating' })} />}
              </span>
              <span className={css({ pb: '4', display: 'flex', flexDirection: 'column', gap: '2', fontSize: 'sm', color: done || now ? 'ink' : 'inkVariant' })}>
                {rung.title}
                {now && <RecentReps recent={progress.recent} />}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function RecentReps({ recent }: { recent: boolean[] }) {
  const clean = recent.filter(Boolean).length
  return (
    <span className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '1.5' })}>
      <span role="img" aria-label={`${clean} clean of the last ${recent.length}`} className={css({ display: 'flex', gap: '1' })}>
        {Array.from({ length: RUNG_OF }, (_, index) => (
          <span key={index} className={css({ w: '2.5', h: '2.5', borderRadius: '2px', borderWidth: '1px', borderColor: recent[index] ? 'green' : 'floating', bg: recent[index] ? 'green' : recent[index] === false ? 'floating' : 'transparent' })} />
        ))}
      </span>
      <span className={css({ fontSize: 'xs', color: 'inkVariant' })}>{RUNG_NEED} clean out of {RUNG_OF} moves you up</span>
    </span>
  )
}

export function CaseTile({ entry, record }: { entry: BoardEntry; record: AlgorithmRecord | undefined }) {
  return (
    <li className={css({ display: 'flex', alignItems: 'center', gap: '3', minW: '0', opacity: entry.state === 'closed' ? '0.6' : '1' })}>
      <CasePicture record={record} size={56} />
      <span className={css({ display: 'flex', flexDirection: 'column', minW: '0', fontSize: 'sm' })}>
        <span className={css({ fontWeight: 'medium' })}>{entry.label}</span>
        <span className={css({ color: entry.state === 'closed' ? 'green' : 'inkVariant' })}>{entry.note}</span>
      </span>
    </li>
  )
}

export const caseTitle = (record: AlgorithmRecord) => sentence(caseLabel(record.id, record.name))
