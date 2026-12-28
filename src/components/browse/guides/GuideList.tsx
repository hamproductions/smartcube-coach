import { css, cx } from 'styled-system/css'
import { Face } from '../../ui/Face'
import { card } from '../../ui/Page'
import { TOPICS, guidesIn } from '../content'
import { plainList } from '../look'
import { guideHref } from './GuidePage'

const row = css({ display: 'flex', alignItems: 'center', minH: '48px', px: '4', py: '2.5', color: 'ink', textDecoration: 'none', fontSize: 'md', fontWeight: 'medium', lineHeight: '1.3', borderRadius: 'sticker', _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' } })

export function GuideList() {
  return (
    <div className={css({ display: 'grid', gap: '6', gridTemplateColumns: { base: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, alignItems: 'start' })}>
      {TOPICS.map((topic) => ({ ...topic, guides: guidesIn(topic.id) })).filter((topic) => topic.guides.length).map((topic) => (
        <section key={topic.id} aria-labelledby={`topic-${topic.id}`} className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}>
          <h2 id={`topic-${topic.id}`} className={css({ display: 'flex', alignItems: 'center', gap: '2.5', fontSize: 'md', fontWeight: 'bold' })}><Face stickers={topic.face} size={28} />{topic.title}</h2>
          <ul className={cx(card, css(plainList))}>{topic.guides.map((guide) => <li key={guide.id}><a href={guideHref(guide.id)} className={row}>{guide.title}</a></li>)}</ul>
        </section>
      ))}
    </div>
  )
}
