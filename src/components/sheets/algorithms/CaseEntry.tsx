import { css } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import { caseInWords, caseTitle, hasOwnName } from '../../../domain/caseTitle'
import type { Arrow } from '../../../sheets/algorithmArrows'
import { AlgText } from '../../ui/AlgText'
import type { ColorScheme } from '../../ui/LastLayerDiagram'
import { SheetPicture } from './SheetPicture'
import type { SheetEntry } from './useAlgorithmSheet'

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const mark = css({ fontSize: 'sm', fontWeight: 'medium', color: 'inkVariant', mr: '1.5', _print: { fontSize: '11px' } })

function Solutions({ entry }: { entry: SheetEntry }) {
  if (!entry.own) return <AlgText alg={entry.book} size="16px" />
  return (
    <span className={css({ display: 'flex', flexDirection: 'column', lineHeight: '1.35' })}>
      <span><span className={mark}>Yours</span><AlgText alg={entry.own} size="16px" /></span>
      <span className={css({ color: 'inkVariant' })}><span className={mark}>Standard</span><AlgText alg={entry.book} size="15px" printSize="11px" /></span>
    </span>
  )
}

export function CaseEntry({ entry, scheme, arrows, covered, open, size, onToggle }: {
  entry: SheetEntry
  scheme: ColorScheme
  arrows?: Arrow[]
  covered: boolean
  open: boolean
  size: number
  onToggle: () => void
}) {
  const { record, reason } = entry
  const name = hasOwnName(record.name) ? caseTitle(record.name) : ''
  const hidden = covered && !open
  return (
    <li data-costly={reason ? '' : undefined} className={css({ display: 'flex', gap: '2.5', alignItems: 'flex-start', minW: '0', breakInside: 'avoid' })}>
      <a href={routeHref({ section: 'browse', detail: 'cases', item: record.id })} className={css({
        flexShrink: '0', p: '0.5', borderRadius: 'control', bg: reason ? 'stop' : 'transparent', printColorAdjust: 'exact',
        _hover: { outline: '2px solid', outlineColor: 'ink' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' },
        _print: { p: '0.5', '& svg': { w: '46px', h: '46px' } }
      })}>
        <SheetPicture record={record} scheme={scheme} arrows={arrows} size={size} label={name || (covered ? 'Open this case' : caseInWords(record))} />
      </a>
      <div className={css({ flex: '1', minW: '0', display: 'flex', flexDirection: 'column', gap: '0.5', pt: '0.5', alignSelf: name || reason ? 'flex-start' : 'center' })}>
        {(name || reason) && (
          <p className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: '2', fontSize: 'sm', lineHeight: '1.35', _print: { fontSize: '11px' } })}>
            {name && <strong className={css({ fontWeight: 'bold' })}>{name}</strong>}
            {reason && <span className={css({ px: '1.5', borderRadius: '6px', bg: 'stop', color: 'body', fontWeight: 'medium', printColorAdjust: 'exact' })}>{sentence(reason)}</span>}
          </p>
        )}
        {covered ? (
          <button type="button" aria-expanded={open} aria-label={hidden ? `Show the algorithm for ${name || 'this case'}` : undefined} onClick={onToggle} className={css({
            w: 'full', minH: '44px', borderRadius: 'control', textAlign: 'left', color: 'ink', cursor: 'pointer',
            '&[aria-expanded=false]': { bg: 'body', color: 'onBody', px: '3', fontSize: 'sm', fontWeight: 'semibold', _hover: { bg: 'key' }, _print: { bg: 'transparent', color: 'transparent', borderBottomWidth: '1px', borderColor: 'outline', borderRadius: '0', minH: '30px' } }
          })}>{hidden ? 'Show' : <Solutions entry={entry} />}</button>
        ) : <Solutions entry={entry} />}
      </div>
    </li>
  )
}
