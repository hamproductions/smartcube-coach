import { useEffect, useRef, useState, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import { caseInWords, caseTitle } from '../../../domain/caseTitle'
import type { AlgorithmRecord } from '../../../domain/models'
import { CasePicture } from '../../ui/CaseTag'
import { linkCardRaw, plainList } from '../look'

export const caseHref = (id: string) => routeHref({ section: 'browse', detail: 'cases', item: id })

/** Holds the room for a picture and draws it once it is about to be seen. */
export function WhenSeen({ size, children }: { size: number; children: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null)
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (seen || !box.current) return
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) setSeen(true) }, { root: document.getElementById('main'), rootMargin: '400px' })
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [seen])
  return <span ref={box} className={css({ display: 'block', flexShrink: '0' })} style={{ width: size, height: size }}>{seen && children}</span>
}

export const tileGrid = css(plainList, { display: 'grid', gap: '2', gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' })

export function CaseTiles({ records, label, notes }: { records: AlgorithmRecord[]; label: string; notes?: Map<string, string> }) {
  // One name under every picture says nothing, the page title already has it.
  const named = records.length < 2 || new Set(records.map((record) => caseTitle(record.name))).size > 1
  return (
    <ul aria-label={label} className={tileGrid}>
      {records.map((record) => {
        const title = named && caseTitle(record.name)
        const note = notes?.get(record.id)
        return (
          <li key={record.id} className={css({ display: 'grid' })}>
            <a href={caseHref(record.id)} aria-label={[caseInWords(record), note].filter(Boolean).join('. ')} className={css(linkCardRaw, { flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', gap: '2', px: '1.5', py: '2.5' })}>
              <WhenSeen size={84}><CasePicture record={record} size={84} silent /></WhenSeen>
              {title && <span className={css({ fontSize: 'xs', fontWeight: 'semibold', lineHeight: '1.2', textAlign: 'center', overflowWrap: 'anywhere' })}>{title}</span>}
              {note && <span className={css({ fontSize: 'xs', color: 'inkVariant', lineHeight: '1.3', textAlign: 'center' })}>{note}</span>}
            </a>
          </li>
        )
      })}
    </ul>
  )
}
