import { css, cx } from 'styled-system/css'
import { caseHref, routeHref } from '../../app/route'
import type { Block } from '../../coaching/compose'
import type { AlgorithmRecord } from '../../domain/models'
import { caseLabel, sentence } from '../../coaching/caseNames'
import type { BoardEntry, PracticeDay } from '../../coaching/today'
import { RUNGS, RUNG_NEED, RUNG_OF, type SkillProgress } from '../../coaching/skills'
import { readingFor, type Reading } from '../../knowledge/forCoach'
import { bluetoothSource } from '../../device/sources'
import { useCubeConnection } from '../../device/CubeConnection'
import { supportsWebBluetooth } from '../../device/webBluetooth'
import { CasePicture } from '../ui/CaseTag'
import { Face } from '../ui/Face'

export const NO_BLUETOOTH = 'This browser cannot talk to a smart cube. Use Chrome or Edge on a computer or Android.'

/** Black plastic that holds stickers. */
export const tray = css({ listStyle: 'none', m: '0', bg: 'body', p: '6px', borderRadius: 'card', display: 'grid', gap: '6px' })
export const tile = css({ bg: 'container', color: 'ink', borderRadius: 'sticker', p: { base: '4', md: '5' }, minW: '0' })

export const caseLink = css({ textDecoration: 'none', _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' } })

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
    <ol aria-label="Last seven days" className={cx(tray, css({ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '4px', p: '5px', w: 'full', maxW: '26rem', borderRadius: 'sticker' }))}>
      {days.map((day) => (
        <li
          key={day.at}
          title={day.done ? 'Practised' : day.today ? 'Not yet today' : 'No practice'}
          className={css({ py: '2.5', textAlign: 'center', borderRadius: '9px', fontSize: 'xs', fontWeight: 'semibold', bg: day.done ? 'go' : 'key', color: day.done ? 'body' : day.today ? 'onBody' : 'onBodyDim' }, day.today && { boxShadow: 'inset 0 0 0 2px {colors.onBody}' })}
        >
          {day.label}<span className={css({ srOnly: true })}>{day.done ? ', practised' : ''}</span>
        </li>
      ))}
    </ol>
  )
}

/** The white face as it fills: the cross, then one corner for each pair. */
const PAIR_FACES = ['.w.www.w.', '.w.www.ww', '.w.wwwwww', '.wwwwwwww', 'wwwwwwwww']

export function BlockPicture({ block, records, size = 72 }: { block: Block; records?: Map<string, AlgorithmRecord>; size?: number }) {
  if (block.kind === 'skill') return <Face stickers={PAIR_FACES[Math.min(block.rung.pairs, PAIR_FACES.length - 1)]} size={size} />
  if (block.kind === 'solves') return <Face stickers="yyyyyyyyy" size={size} />
  const ids = [...new Set(block.caseIds)].slice(0, 3)
  return <>{ids.map((id) => <CasePicture key={id} record={records?.get(id)} size={size} />)}</>
}

const readingLink = css({ display: 'inline-flex', alignItems: 'center', minH: '44px', color: 'ink', textDecoration: 'underline', textUnderlineOffset: '3px', _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' } })

export function ReadingLinks({ reading: { guide, sheet } }: { reading: Reading }) {
  return (
    <span className={css({ display: 'flex', flexWrap: 'wrap', columnGap: '4', fontSize: 'sm', lineHeight: '1.3', fontWeight: 'medium' })}>
      {guide && <a href={routeHref({ section: 'browse', detail: 'guides', item: guide.id })} className={readingLink}>{guide.title}</a>}
      {sheet && <a href={routeHref({ section: 'sheets', detail: sheet.id })} className={readingLink}>Sheet: {sheet.title}</a>}
    </span>
  )
}

export function BlockTile({ block, records, done }: { block: Block; records?: Map<string, AlgorithmRecord>; done?: number }) {
  const over = done !== undefined && done >= block.reps
  const count = over ? 'Done' : done ? `${done} of ${block.reps} done` : block.kind === 'solves' ? '' : `${block.reps} times`
  return (
    <li className={cx(tile, css({ display: 'flex', flexDirection: { base: 'row', md: 'column' }, alignItems: { base: 'center', md: 'stretch' }, gap: '4', opacity: over ? '0.6' : '1' }))}>
      <span className={css({ display: 'flex', flexWrap: 'wrap', gap: '2', minH: { md: '72px' }, w: { base: '72px', md: 'auto' }, flexShrink: '0', '& > *:nth-child(n+2)': { display: { base: 'none', md: 'block' } } })}><BlockPicture block={block} records={records} /></span>
      <span className={css({ display: 'flex', flexDirection: 'column', gap: '1.5', minW: '0', flex: '1' })}>
        <strong className={css({ fontSize: 'lg', lineHeight: '1.2', fontWeight: 'bold', textWrap: 'balance' })}>{block.title}</strong>
        <span className={css({ fontSize: 'sm', lineHeight: '1.45', color: 'inkVariant' })}>{block.why}</span>
        {count && <span className={css({ mt: { md: 'auto' }, pt: '1', fontSize: 'sm', fontWeight: 'semibold' })}>{count}</span>}
        <ReadingLinks reading={readingFor(block)} />
      </span>
    </li>
  )
}

export function Ladder({ progress, title }: { progress: SkillProgress; title: string }) {
  const rungs = RUNGS[progress.skill]
  return (
    <div className={cx(tile, css({ borderRadius: 'card', display: 'flex', flexDirection: 'column', gap: '4' }))}>
      <h3 className={css({ fontSize: 'lg', fontWeight: 'bold' })}>{title}</h3>
      <ol className={css({ listStyle: 'none', p: '0', m: '0', display: 'flex', flexDirection: 'column', gap: '2' })}>
        {rungs.map((rung, index) => {
          const done = progress.finished || index < progress.index
          const now = !progress.finished && index === progress.index
          return (
            <li key={rung.id} aria-current={now ? 'step' : undefined} className={css({ display: 'flex', gap: '3', alignItems: 'flex-start', p: now ? '3' : '0', mx: now ? '-3' : '0', borderRadius: 'control', bg: now ? 'surface' : 'transparent' })}>
              <span className={css({ display: 'grid', placeItems: 'center', w: '8', h: '8', flexShrink: '0', borderRadius: '9px', fontSize: 'sm', fontWeight: 'bold', bg: 'body', color: 'onBody', p: '3px' })}>
                <span className={css({ display: 'grid', placeItems: 'center', w: 'full', h: 'full', borderRadius: '6px', bg: done ? 'go' : now ? 'cube.d' : 'key', color: done || now ? 'body' : 'onBodyDim' })}>{index + 1}</span>
              </span>
              <span className={css({ display: 'flex', flexDirection: 'column', gap: '2', pt: '1.5', fontSize: 'sm', lineHeight: '1.35', fontWeight: now ? 'semibold' : 'normal', color: done || now ? 'ink' : 'inkVariant' })}>
                {rung.title}{done && <span className={css({ srOnly: true })}>, done</span>}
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
    <span className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: '3', rowGap: '1.5' })}>
      <span role="img" aria-label={`${clean} clean of the last ${recent.length}`} className={css({ display: 'flex', gap: '2px', p: '3px', bg: 'body', borderRadius: '7px' })}>
        {Array.from({ length: RUNG_OF }, (_, index) => <span key={index} className={css({ w: '3', h: '3', borderRadius: '4px', bg: recent[index] ? 'go' : recent[index] === false ? 'stop' : 'key' })} />)}
      </span>
      <span className={css({ fontSize: 'xs', fontWeight: 'normal', color: 'inkVariant' })}>{RUNG_NEED} clean out of {RUNG_OF} moves you up</span>
    </span>
  )
}

export function CaseTile({ entry, record }: { entry: BoardEntry; record: AlgorithmRecord | undefined }) {
  return (
    <li className={css({ display: 'grid' })}>
      <a href={caseHref(entry.caseId)} className={cx(tile, caseLink, css({ display: 'flex', alignItems: 'center', gap: '4', p: '3' }))}>
        <CasePicture record={record} size={64} silent />
        <span className={css({ display: 'flex', flexDirection: 'column', gap: '0.5', minW: '0', fontSize: 'sm', lineHeight: '1.3' })}>
          <span className={css({ fontWeight: 'semibold' })}>{entry.label}</span>
          <span className={css({ color: entry.state === 'closed' ? 'good' : 'inkVariant' })}>{entry.note}</span>
        </span>
      </a>
    </li>
  )
}

export const caseTitle = (record: AlgorithmRecord) => sentence(caseLabel(record.id, record.name))
