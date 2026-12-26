import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { primaryButton } from '../components/ui/Page'
import { waitForRequest } from '../personal-sync/handover'
import { downloadBackup, exportAllData } from '../storage/transfer'
import { Notice } from './Notice'
import { collections } from './collections'
import type { Handover } from './sync'

const RECEIVERS = [import.meta.env.VITE_PERSONAL_ORIGIN ?? 'https://personal.ham-san.net']
type Request = Awaited<ReturnType<typeof waitForRequest>>

function HandoverPage() {
  const [request, setRequest] = useState<Request | 'waiting'>('waiting')
  const [state, setState] = useState<{ step: 'ask' | 'sending' | 'done'; error?: string }>({ step: 'ask' })
  useEffect(() => { void waitForRequest('smartcube-coach', RECEIVERS).then(setRequest) }, [])

  if (request === 'waiting') return <Notice title="One moment"><p role="status">Connecting to the window that opened this page</p></Notice>
  if (!request) return <Notice title="Nothing to send" actions={<a className={primaryButton} href={import.meta.env.BASE_URL}>Open the coach</a>}><p>This page only works when your own copy of the coach opens it.</p></Notice>

  const send = async () => {
    setState({ step: 'sending' })
    try {
      const data: Handover = { backup: await exportAllData(), choices: await collections.choices.entries!() }
      downloadBackup({ ...data.backup, choices: data.choices } as typeof data.backup)
      await request.send(data)
      setState({ step: 'done' })
    } catch (reason) {
      setState({ step: 'ask', error: reason instanceof Error ? reason.message : 'Sending did not work' })
    }
  }
  if (state.step === 'done') return <Notice title="Sent"><p>You can close this window. Everything is still here as well.</p></Notice>
  return (
    <Notice title="Send your progress?" actions={<button type="button" className={primaryButton} disabled={state.step === 'sending'} onClick={() => void send()}>Save a backup and send</button>}>
      <p>All solves, drills and settings in this browser are copied to {new URL(request.origin).host}. A backup file is saved first.</p>
      <p role="status">{state.error ?? (state.step === 'sending' ? 'Sending' : '')}</p>
    </Notice>
  )
}

export const openHandover = (root: HTMLElement) => createRoot(root).render(<HandoverPage />)
