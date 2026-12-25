import { useEffect, useRef, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { navigate, routeHref } from '../../app/route'
import { suspendSolveCapture } from '../../device/CubeConnection'
import { sheetById } from '../../sheets/sheets'
import { Face } from '../ui/Face'
import { TRAINERS, TRAINER_STAGES, type TrainerInfo } from './trainers'

const railLink = css({
  display: 'flex', alignItems: 'center', gap: '3', minH: '44px', minW: '44px', flexShrink: '0', px: '2.5', borderRadius: 'control',
  fontSize: 'sm', fontWeight: 'medium', color: 'ink', textDecoration: 'none', whiteSpace: 'nowrap',
  _hover: { bg: 'floating' },
  _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' },
  '&[aria-current=page]': { color: 'onFace', bg: 'face', fontWeight: 'bold' }
})

const sheetLink = css({ display: 'inline-flex', alignItems: 'center', minH: '44px', fontSize: 'sm', fontWeight: 'semibold', color: 'ink', textDecoration: 'underline', textUnderlineOffset: '4px', _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' } })

export function TrainerPage({ trainer, children }: { trainer: TrainerInfo; children: ReactNode }) {
  const chips = useRef<HTMLElement>(null)
  useEffect(() => {
    const row = chips.current
    const current = row?.querySelector<HTMLElement>('[aria-current=page]')
    if (row && current) row.scrollLeft = current.offsetLeft - row.clientWidth / 2 + current.clientWidth / 2
  }, [trainer.id])

  useEffect(() => {
    void suspendSolveCapture(true)
    return () => { void suspendSolveCapture(false) }
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (document.querySelector('[role=dialog]')) return
      navigate({ section: 'train' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={css({ w: 'full', flex: '1', display: 'grid', gridTemplateColumns: { base: 'minmax(0, 1fr)', lg: '15rem minmax(0, 1fr)' }, minH: '0' })}>
      <nav aria-label="Trainers" className={css({ display: { base: 'none', lg: 'flex' }, flexDirection: 'column', gap: '4', px: '3', py: '5', bg: 'container', overflowY: 'auto' })}>
        <a href={routeHref({ section: 'train' })} className={railLink}>All training</a>
        {TRAINER_STAGES.map((stage) => (
          <div key={stage} className={css({ display: 'flex', flexDirection: 'column', gap: '0.5' })}>
            <span className={css({ px: '2.5', pb: '1', fontSize: 'xs', fontWeight: 'medium', color: 'inkVariant' })}>{stage}</span>
            {TRAINERS.filter((entry) => entry.stage === stage).map((entry) => (
              <a key={entry.id} href={routeHref({ section: 'train', detail: entry.id })} aria-current={entry.id === trainer.id ? 'page' : undefined} className={railLink}>
                <Face stickers={entry.face} size={26} />
                <span className={css({ flex: '1', truncate: true })}>{entry.name}</span>
              </a>
            ))}
          </div>
        ))}
      </nav>
      <div className={css({ minW: '0', maxW: '1280px', w: 'full', mx: 'auto', px: { base: '4', md: '8' }, py: { base: '2', md: '7' }, display: 'flex', flexDirection: 'column', gap: { base: '3', md: '6' } })}>
        <nav ref={chips} aria-label="Switch trainer" className={css({ display: { base: 'flex', lg: 'none' }, gap: '1', overflowX: 'auto', mx: { base: '-4', md: '-8' }, px: { base: '4', md: '8' } })}>
          <a href={routeHref({ section: 'train' })} className={railLink}>All</a>
          {TRAINERS.map((entry) => (
            <a key={entry.id} href={routeHref({ section: 'train', detail: entry.id })} aria-current={entry.id === trainer.id ? 'page' : undefined} className={railLink}>{entry.name}</a>
          ))}
        </nav>
        <header className={css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: '6', rowGap: '1' })}>
          <div className={css({ display: 'flex', flexDirection: 'column', gap: '1.5', minW: '0' })}>
            <h1 className={css({ fontSize: { base: '26px', md: '40px' }, lineHeight: '1.05', fontWeight: 'heavy', letterSpacing: '-0.03em' })}>{trainer.name}</h1>
            <p className={css({ display: { base: 'none', md: 'block' }, color: 'inkVariant', fontSize: 'md', lineHeight: '1.45', maxW: '62ch' })}>{trainer.purpose}</p>
          </div>
          {trainer.sheets && (
            <nav aria-label="Cheat sheets" className={css({ display: 'flex', gap: '4' })}>
              {trainer.sheets.map((id) => <a key={id} href={routeHref({ section: 'sheets', detail: id })} className={sheetLink}>{trainer.sheets!.length > 1 ? `${sheetById(id)!.title} sheet` : 'Cheat sheet'}</a>)}
            </nav>
          )}
        </header>
        <div className={css({ flex: '1', minH: '0', display: 'flex', flexDirection: 'column' })}>{children}</div>
      </div>
    </div>
  )
}
