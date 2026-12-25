import { useEffect, useMemo, useRef, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import type { Word } from '../../../knowledge/types'
import { sheetById } from '../../../sheets/sheets'
import { card, fieldLabel, sectionTitle, textInputRaw } from '../../ui/Page'
import { WORDS, guideById, wordById } from '../content'
import { guideHref } from '../guides/GuidePage'
import { noPrint, plainList, quiet, textLinkRaw } from '../look'
import { SHORTEST, findWords, tidy } from '../search'

export const wordHref = (id: string) => routeHref({ section: 'browse', detail: 'words', item: id })

const letterOf = (word: Word) => (/^[a-z]/i.test(word.word) ? word.word[0].toUpperCase() : '0 to 9')
const linkRow = css(textLinkRaw, noPrint, { fontSize: 'sm' })

function Entry({ word, wanted }: { word: Word; wanted: boolean }) {
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!wanted) return
    row.current?.scrollIntoView?.({ block: 'center' })
    row.current?.querySelector('a')?.focus({ preventScroll: true })
  }, [wanted])
  const guide = guideById(word.guide)
  const sheet = sheetById(word.sheet)
  return (
    <div ref={row} data-wanted={wanted || undefined} className={css({ display: 'grid', gridTemplateColumns: { base: 'minmax(0, 1fr)', md: '200px minmax(0, 1fr)' }, columnGap: '6', rowGap: '1', px: { base: '4', md: '5' }, py: '3.5', borderTopWidth: '1px', borderColor: 'floating', _first: { borderTopWidth: '0' }, '&[data-wanted]': { boxShadow: 'inset 0 0 0 3px {colors.ink}', borderRadius: 'card' } })}>
      <dt className={css({ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minW: '0' })}>
        <a href={wordHref(word.id)} aria-current={wanted ? 'true' : undefined} className={css(textLinkRaw, { fontSize: 'md', fontWeight: 'bold', lineHeight: '1.25', textDecorationColor: 'transparent' })}>{word.word}</a>
        {word.also && word.also.length > 0 && <span className={css({ fontSize: 'xs', color: 'inkVariant', lineHeight: '1.4' })}>also {word.also.join(', ')}</span>}
      </dt>
      <dd className={css({ m: '0', fontSize: { base: 'sm', md: 'md' }, lineHeight: '1.55', maxW: '66ch', pt: { md: '2.5' } })}>
        {word.meaning}
        {(guide || sheet) && (
          <span className={css({ display: 'flex', flexWrap: 'wrap', columnGap: '5' })}>
            {guide && <a href={guideHref(guide.id)} className={linkRow}>Guide: {guide.title}</a>}
            {sheet && <a href={routeHref({ section: 'sheets', detail: sheet.id })} className={linkRow}>Sheet: {sheet.title}</a>}
          </span>
        )}
      </dd>
    </div>
  )
}

export function WordsPage({ id }: { id?: string }) {
  const [query, setQuery] = useState('')
  const inOrder = useMemo(() => [...WORDS].sort((left, right) => left.word.localeCompare(right.word, 'en', { sensitivity: 'base', numeric: true })), [])
  const shown = tidy(query).length < SHORTEST ? inOrder : findWords(inOrder, query)
  const searched = shown !== inOrder
  const letters = useMemo(() => {
    const groups = new Map<string, Word[]>()
    for (const word of searched ? [] : shown) groups.set(letterOf(word), [...(groups.get(letterOf(word)) ?? []), word])
    return [...groups]
  }, [shown, searched])
  const missing = id !== undefined && !wordById(id)

  if (!WORDS.length) return <p className={quiet}>No words have been written yet.</p>
  const list = (words: Word[]) => <dl className={cx(card, css({ m: '0' }))}>{words.map((word) => <Entry key={word.id} word={word} wanted={word.id === id} />)}</dl>
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '7' })}>
      {missing && <p role="status" className={quiet}>That word is not in the list. Here are all of them.</p>}
      <label className={cx(fieldLabel, css(noPrint, { maxW: '420px', fontWeight: 'medium' }))}>
        Find a word
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder={`${WORDS.length} words`} className={css(textInputRaw)} />
      </label>
      {searched && (shown.length ? list(shown) : <p className={quiet}>No word matches "{query.trim()}".</p>)}
      {letters.map(([letter, words]) => (
        <section key={letter} aria-label={letter} className={css({ display: 'grid', gridTemplateColumns: { base: 'minmax(0, 1fr)', md: '64px minmax(0, 1fr)' }, gap: '2' })}>
          <h2 className={sectionTitle}>{letter}</h2>
          <ul className={css(plainList)}><li>{list(words)}</li></ul>
        </section>
      ))}
    </div>
  )
}
