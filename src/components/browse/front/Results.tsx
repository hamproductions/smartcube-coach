import { useEffect, useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import { SHEETS } from '../../../sheets/sheets'
import { Face } from '../../ui/Face'
import { Section, secondaryButton } from '../../ui/Page'
import { CaseTiles } from '../cases/CaseTiles'
import { buildEverySet, everyCase } from '../cases/library'
import { useStored } from '../cases/useStored'
import { GUIDES, WORDS, topicOf } from '../content'
import { guideHref } from '../guides/GuidePage'
import { linkCardRaw, plainList, quiet } from '../look'
import { findCases, findGuides, findSheets, findWords } from '../search'
import { wordHref } from '../words/WordsPage'

const FIRST_CASES = 12
const MORE_CASES = 36

const grid = css(plainList, { display: 'grid', gap: '2', gridTemplateColumns: { base: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' } })

function Found({ href, title, line, face }: { href: string; title: string; line: string; face?: string }) {
  return (
    <li>
      <a href={href} className={css(linkCardRaw, { alignItems: 'center', gap: '3.5', p: '3', h: 'full' })}>
        {face && <Face stickers={face} size={44} />}
        <span className={css({ display: 'flex', flexDirection: 'column', gap: '0.5', minW: '0' })}>
          <span className={css({ fontWeight: 'bold', lineHeight: '1.3' })}>{title}</span>
          <span className={css({ fontSize: 'sm', color: 'inkVariant', lineHeight: '1.45', lineClamp: '3' })}>{line}</span>
        </span>
      </a>
    </li>
  )
}

function useEveryCase() {
  const stored = useStored()
  const [built, setBuilt] = useState(false)
  useEffect(() => {
    let stopped = false
    void buildEverySet(() => stopped).then(() => { if (!stopped) setBuilt(true) })
    return () => { stopped = true }
  }, [])
  return useMemo(() => (built && stored ? everyCase(stored) : undefined), [built, stored])
}

export function Results({ query }: { query: string }) {
  const records = useEveryCase()
  const [many, setMany] = useState(FIRST_CASES)
  useEffect(() => setMany(FIRST_CASES), [query])
  const guides = useMemo(() => findGuides(GUIDES, query), [query])
  const sheets = useMemo(() => findSheets(SHEETS, query), [query])
  const words = useMemo(() => findWords(WORDS, query), [query])
  const cases = useMemo(() => (records ? findCases(records, query) : []), [records, query])
  const total = guides.length + sheets.length + words.length + cases.length
  const counted = `${total} ${total === 1 ? 'result' : 'results'}`

  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: { base: '8', md: '10' } })}>
      <p role="status" className={total ? css({ srOnly: true }) : quiet}>
        {total ? counted : records ? `Nothing matches "${query.trim()}". Try the name of a case, a few turns with spaces between them, or one word such as cross.` : 'Searching.'}
      </p>
      {guides.length > 0 && <Section id="found-guides" title="Guides"><ul className={grid}>{guides.map((guide) => <Found key={guide.id} href={guideHref(guide.id)} title={guide.title} line={guide.line} face={topicOf(guide).face} />)}</ul></Section>}
      {sheets.length > 0 && <Section id="found-sheets" title="Sheets"><ul className={grid}>{sheets.map((sheet) => <Found key={sheet.id} href={routeHref({ section: 'sheets', detail: sheet.id })} title={sheet.title} line={sheet.line} face={sheet.face} />)}</ul></Section>}
      {cases.length > 0 && (
        <Section id="found-cases" title="Cases" description={cases.length > many ? `${cases.length} match, the closest first.` : undefined}>
          <CaseTiles label="Cases found" records={cases.slice(0, many)} />
          {cases.length > many && <p><button type="button" onClick={() => setMany((count) => count + MORE_CASES)} className={secondaryButton}>Show {Math.min(MORE_CASES, cases.length - many)} more</button></p>}
        </Section>
      )}
      {words.length > 0 && <Section id="found-words" title="Words"><ul className={grid}>{words.map((word) => <Found key={word.id} href={wordHref(word.id)} title={word.word} line={word.meaning} />)}</ul></Section>}
    </div>
  )
}
