import { useRef, useState } from 'react'
import { css } from 'styled-system/css'
import { addBackup } from '../../personal/sync'
import { repositories } from '../../storage/database'
import { secondaryButton } from '../ui/Page'

const countSolves = async () => (await repositories.solves.all()).length

/** The way back for the file of "Export all data". It only fills in what is missing. */
export function AddBackup({ onAdded }: { onAdded: () => void }) {
  const picker = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<{ text: string; isError?: boolean }>()
  const [isBusy, setIsBusy] = useState(false)
  const read = async (file: File) => {
    setIsBusy(true)
    setState({ text: 'Reading the backup.' })
    try {
      const before = await countSolves()
      let backup: unknown
      try { backup = JSON.parse(await file.text()) } catch { throw new Error('That is not a Smart Cube Coach backup. Choose a file made with Export all data.') }
      await addBackup({ backup } as Parameters<typeof addBackup>[0])
      const added = await countSolves() - before
      setState({ text: added ? `Added ${added} ${added === 1 ? 'solve' : 'solves'} and everything else that was missing here.` : 'You already had every solve in it. Anything else that was missing has been added.' })
      onAdded()
    } catch (error) {
      setState({ text: `${(error instanceof Error ? error.message : 'The backup could not be read').replace(/\.$/, '')}.`, isError: true })
    } finally {
      setIsBusy(false)
    }
  }
  return (
    <>
      <button type="button" disabled={isBusy} onClick={() => picker.current?.click()} className={secondaryButton}>{isBusy ? 'Adding...' : 'Add a backup'}</button>
      <input ref={picker} type="file" accept="application/json,.json" aria-label="Backup file" hidden onChange={(event) => { const [file] = event.target.files ?? []; event.target.value = ''; if (file) void read(file) }} />
      {state && <p role={state.isError ? 'alert' : 'status'} className={css({ flexBasis: 'full', fontSize: 'sm', lineHeight: '1.4' }, state.isError ? { color: 'error' } : { color: 'ink' })}>{state.text}</p>}
    </>
  )
}
