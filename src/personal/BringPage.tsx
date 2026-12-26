import { useRef, useState } from 'react'
import { primaryButton, secondaryButton } from '../components/ui/Page'
import type { SmartCubeCoachBackup } from '../domain/models'
import { requestHandover } from '../personal-sync/handover'
import { Notice } from './Notice'
import { addBackup, APP, PUBLIC_COPY, type Handover } from './sync'

type State = { step: 'start' | 'waiting' | 'saving' | 'done'; sent?: boolean; error?: string }

function fromFile(text: string): Handover {
  let file: SmartCubeCoachBackup & Pick<Handover, 'choices'>
  try { file = JSON.parse(text) } catch { throw new Error('This file cannot be read. Nothing was changed') }
  return { backup: file, choices: file?.choices }
}

export function BringPage() {
  const [state, setState] = useState<State>({ step: 'start' })
  const input = useRef<HTMLInputElement>(null)

  const save = async (data: Handover) => {
    setState({ step: 'saving' })
    const sent = await addBackup(data)
    setState({ step: 'done', sent })
  }
  const fail = (reason: unknown) => setState({ step: 'start', error: reason instanceof Error ? reason.message : 'That did not work' })
  const open = () => {
    setState({ step: 'waiting' })
    requestHandover(APP, PUBLIC_COPY, (data) => save(data as Handover)).catch(fail)
  }
  const read = (file: File) => file.text().then((text) => save(fromFile(text))).catch(fail)

  if (state.step === 'done') {
    return (
      <Notice title="Your progress is here" actions={<a className={primaryButton} href={import.meta.env.BASE_URL}>Open the coach</a>}>
        <p>{state.sent ? 'It is on this device and in your account.' : 'It is on this device. It has not reached your account yet and goes there by itself when the coach is open and connected.'} The public copy still has everything too.</p>
      </Notice>
    )
  }
  const busy = state.step !== 'start'
  return (
    <Notice
      title="Bring your progress"
      actions={<>
        <button type="button" className={primaryButton} disabled={busy} onClick={open}>Open the public copy</button>
        <button type="button" className={secondaryButton} disabled={busy} onClick={() => input.current?.click()}>Use a backup file</button>
        <a className={secondaryButton} href={import.meta.env.BASE_URL}>Open without it</a>
        <input ref={input} type="file" accept="application/json,.json" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void read(file) }} />
      </>}
    >
      <p>Your solves so far are in the public copy, in this browser. It opens in a new window, saves a backup file and sends everything here. Nothing is deleted there.</p>
      <p role="status">{state.error ?? (state.step === 'waiting' ? 'Waiting for the other window. If it shows the coach instead of a question, close it and press the button again' : state.step === 'saving' ? 'Saving your progress' : '')}</p>
    </Notice>
  )
}
