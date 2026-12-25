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
          {state.busy ? 'Reading your solves' : state.error ?? (state.receipt ? `${state.receipt.solves.toLocaleString('en-US')} solves imported` : 'On acubemy: export all solves as JSON.')}
        </span>
        <input ref={input} type="file" accept="application/json,.json" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void read(file) }} />
      </div>
    </Section>
  )
}
