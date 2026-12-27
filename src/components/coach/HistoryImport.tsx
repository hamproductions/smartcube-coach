import { useEffect, useRef, useState } from 'react'
import { css } from 'styled-system/css'
import { importHistoryText, readHistoryReceipt, type HistoryReceipt } from '../../coaching/history/importHistory'
import { Section, secondaryButton } from '../ui/Page'

export function HistoryImport({ onImported }: { onImported?(receipt: HistoryReceipt): void }) {
  const input = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<{ busy?: boolean; error?: string; receipt?: HistoryReceipt }>({})
  useEffect(() => { void readHistoryReceipt().then((receipt) => setState((current) => ({ ...current, receipt }))).catch(() => undefined) }, [])

  const read = async (file: File) => {
    setState((current) => ({ busy: true, receipt: current.receipt }))
    try {
      const receipt = await importHistoryText(await file.text())
      setState({ receipt })
      onImported?.(receipt)
    } catch (reason) {
      setState((current) => ({ receipt: current.receipt, error: reason instanceof Error ? reason.message : 'That file could not be read' }))
    }
  }

  return (
    <Section id="acubemy-history" title="Your acubemy solves" description="The coach picks your cases from them. The file stays in this browser.">
      <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3' })}>
        <button type="button" className={secondaryButton} disabled={state.busy} onClick={() => input.current?.click()}>{state.receipt ? 'Import a newer export' : 'Choose the export file'}</button>
        <span role="status" className={css({ fontSize: 'sm', color: state.error ? 'error' : 'inkVariant' })}>
          {state.busy ? 'Reading your solves' : state.error ?? (state.receipt ? `${state.receipt.solves.toLocaleString('en-US')} solves in that file${state.receipt.added === undefined ? '' : `, ${state.receipt.added.toLocaleString('en-US')} of them new`}` : '')}
        </span>
        <input ref={input} type="file" accept="application/json,.json" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void read(file) }} />
      </div>
      <details className={css({ mt: '3' })}>
        <summary className={css({ cursor: 'pointer', fontWeight: 'medium', py: '2.5' })}>How to get the file</summary>
        <ol className={css({ listStyle: 'decimal', pl: '5', display: 'flex', flexDirection: 'column', gap: '1.5', lineHeight: '1.45', maxW: '60ch' })}>
          <li>Open <a href="https://acubemy.com/playground" target="_blank" rel="noreferrer" className={css({ fontWeight: 'semibold', textDecoration: 'underline', textUnderlineOffset: '4px' })}>acubemy.com</a> in a browser and log in. Their phone app has no export.</li>
          <li>Tap the person at the top right, then Settings, then Export Data. It is part of their Premium plan.</li>
          <li>Leave JSON and All Solves as they are and switch on Include Raw Data & Gyro Data.</li>
          <li>Tap Export Data, come back here and choose the file. Solves you already have are not doubled.</li>
        </ol>
      </details>
    </Section>
  )
}
