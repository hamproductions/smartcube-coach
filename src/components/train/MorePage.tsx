import { css } from 'styled-system/css'
import { routeHref } from '../../app/route'
import { Face } from '../ui/Face'
import { sectionTitle } from '../ui/Page'
import { TRAINERS, type TrainerInfo } from './trainers'

const GROUPS: Array<{ title: string; kind: TrainerInfo['kind'] }> = [
  { title: 'With the cube', kind: 'cube' },
  { title: 'Looking and memory', kind: 'eyes' },
  { title: 'Your cases', kind: 'cases' }
]

const rowClass = css({
  display: 'flex', alignItems: 'center', gap: '4', minH: '60px', px: '3', borderRadius: 'control', bg: 'container', color: 'ink', textDecoration: 'none', fontWeight: 'semibold',
  _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' }
})

export function MorePage() {
  return (
    <div className={css({ w: 'full', maxW: '720px', mx: 'auto', px: '4', py: { base: '4', md: '10' }, display: 'flex', flexDirection: 'column', gap: '6' })}>
      <div className={css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between' })}>
        <h1 className={css({ fontSize: '26px', fontWeight: 'heavy', letterSpacing: '-0.03em' })}>More</h1>
        <a href={routeHref({ section: 'train' })} className={css({ display: 'inline-flex', alignItems: 'center', minH: '44px', px: '4', borderRadius: 'control', bg: 'face', color: 'onFace', fontWeight: 'bold', textDecoration: 'none', _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' } })}>Back to cases</a>
      </div>
      {GROUPS.map((group) => (
        <section key={group.kind} aria-labelledby={`more-${group.kind}`} className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}>
          <h2 id={`more-${group.kind}`} className={sectionTitle}>{group.title}</h2>
          <ul className={css({ listStyle: 'none', m: '0', p: '0', display: 'grid', gap: '1.5', gridTemplateColumns: { base: '1fr', md: 'repeat(2, minmax(0, 1fr))' } })}>
            {group.kind === 'cube' && <li><a href={routeHref({ section: 'train', detail: 'plan' })} className={rowClass}><Face stickers="yyyyyy..." size={36} />Your plan</a></li>}
            {TRAINERS.filter((trainer) => trainer.kind === group.kind).map((trainer) => <li key={trainer.id}><a href={routeHref({ section: 'train', detail: trainer.id })} className={rowClass}><Face stickers={trainer.face} size={36} />{trainer.name}</a></li>)}
          </ul>
        </section>
      ))}
    </div>
  )
}
