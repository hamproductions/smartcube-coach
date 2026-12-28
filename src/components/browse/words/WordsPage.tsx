import { useEffect, useMemo, useRef, useState } from 'react'
import { css } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import type { Word } from '../../../knowledge/types'
import { sheetById } from '../../../sheets/sheets'
import { card, sectionTitle, textInputRaw } from '../../ui/Page'
import { WORDS, guideById, wordById } from '../content'
import { guideHref } from '../guides/GuidePage'
import { noPrint, plainList, quiet, textLinkRaw } from '../look'
import { SHORTEST, findWords, tidy } from '../search'

export const wordHref = (id: string) => routeHref({ section: 'browse', detail: 'words', item: id })

const letterOf = (word: Word) => (/^[a-z]/i.test(word.word) ? word.word[0].toUpperCase() : '0 to 9')
const linkRow = css(textLinkRaw, noPrint, { fontSize: 'sm' })

function Entry({ word, wanted }: { word: Word; wanted: boolean }) {
  const row = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (!wanted) return
    row.current?.scrollIntoView?.({ block: 'center' })
    row.current?.querySelector('a')?.focus({ preventScroll: true })
  }, [wanted])
  const guide = guideById(word.guide)
  const sheet = sheetById(word.sheet)
  return (
    <details ref={row} open={wanted || undefined} className={css({ borderTopWidth: '1px', borderColor: 'floating', _first: { borderTopWidth: '0' }, '&[open] summary': { fontWeight: 'bold' } })}>
      <summary className={css({ display: 'flex', alignItems: 'center', minH: '48px', px: '4', fontSize: 'md', fontWeight: 'medium', cursor: 'pointer', listStyle: 'none', '&::-webkit-details-marker': { display: 'none' }, _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' } })}>{word.word}</summary>
      <div className={css({ px: '4', pb: '3', fontSize: 'md', lineHeight: '1.5', maxW: '66ch' })}>
        {word.meaning}
        <span className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: '5', fontSize: 'sm', color: 'inkVariant' })}>
          {word.also && word.also.length > 0 && <span>also {word.also.join(', ')}</span>}
          {guide && <a href={guideHref(guide.id)} className={linkRow}>Guide: {guide.title}</a>}
          {sheet && <a href={routeHref({ section: 'sheets', detail: sheet.id })} className={linkRow}>Sheet: {sheet.title}</a>}
          <a href={wordHref(word.id)} aria-label={word.word} aria-current={wanted ? 'true' : undefined} className={linkRow}>Link</a>
        </span>
      </div>
    </details>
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
  const list = (words: Word[]) => <div className={card}>{words.map((word) => <Entry key={word.id} word={word} wanted={word.id === id} />)}</div>
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}>
      {missing && <p role="status" className={quiet}>That word is not in the list. Here are all of them.</p>}
      <label className={css(noPrint, { maxW: '420px' })}>
        <span className={css({ srOnly: true })}>Find a word</span>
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
