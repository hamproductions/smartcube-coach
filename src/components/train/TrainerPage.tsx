import { useEffect, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { navigate, routeHref } from '../../app/route'
import { suspendSolveCapture } from '../../device/CubeConnection'
import { useTurning } from '../../device/cubeRemote'
import { useCubeInUse } from '../../device/restingCube'
import { sheetById } from '../../sheets/sheets'
import type { TrainerInfo } from './trainers'

/** A drill counts as started for this long after a turn. */
const JUST_TURNED_MS = 30_000

const backLink = css({ display: 'inline-flex', alignItems: 'center', minH: '44px', minW: '44px', px: '3', borderRadius: 'control', bg: 'container', color: 'ink', fontSize: 'sm', fontWeight: 'semibold', textDecoration: 'none', _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' } })

const sheetLink = css({ display: 'inline-flex', alignItems: 'center', minH: '44px', fontSize: 'sm', fontWeight: 'semibold', color: 'ink', textDecoration: 'underline', textUnderlineOffset: '4px', _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' } })

export function TrainerPage({ trainer, children }: { trainer: TrainerInfo; children: ReactNode }) {
  useEffect(() => {
    void suspendSolveCapture(true)
    return () => { void suspendSolveCapture(false) }
  }, [])

  useCubeInUse(useTurning(true, JUST_TURNED_MS))

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (document.querySelector('[role=dialog]')) return
      navigate({ section: 'train', detail: 'more' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={css({ minW: '0', maxW: '1280px', w: 'full', flex: '1', mx: 'auto', px: { base: '4', md: '8' }, py: { base: '2', md: '7' }, display: 'flex', flexDirection: 'column', gap: { base: '3', md: '6' } })}>
      <header className={css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: '6', rowGap: '1' })}>
        <div className={css({ display: 'flex', alignItems: 'center', gap: '3', minW: '0' })}>
          <a href={routeHref({ section: 'train', detail: 'more' })} className={backLink}>Back</a>
          <h1 className={css({ fontSize: { base: '22px', md: '34px' }, lineHeight: '1.05', fontWeight: 'heavy', letterSpacing: '-0.03em' })}>{trainer.name}</h1>
        </div>
          {trainer.sheets && (
            <nav aria-label="Cheat sheets" className={css({ display: 'flex', gap: '4' })}>
              {trainer.sheets.map((id) => <a key={id} href={routeHref({ section: 'sheets', detail: id })} className={sheetLink}>{trainer.sheets!.length > 1 ? `${sheetById(id)!.title} sheet` : 'Cheat sheet'}</a>)}
            </nav>
          )}
      </header>
      <div className={css({ flex: '1', minH: '0', display: 'flex', flexDirection: 'column' })}>{children}</div>
    </div>
  )
}
