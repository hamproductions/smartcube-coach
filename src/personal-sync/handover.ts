import type { Json } from './types'

const KIND = 'personal-handover'
type Message = { kind: typeof KIND; step: 'ready' | 'data' | 'received' | 'failed'; app: string; data?: Json; message?: string }

const isMessage = (value: unknown, app: string): value is Message =>
  value !== null && typeof value === 'object' && (value as Message).kind === KIND && (value as Message).app === app

/** Signed-in side. Call it from a click: it opens the public copy, which asks before it sends anything. */
export function requestHandover(app: string, publicUrl: string, save: (data: Json) => Promise<void>) {
  const address = new URL(publicUrl)
  address.searchParams.set('handover', '1')
  const page = window.open(address)
  if (!page) return Promise.reject(new Error('The browser blocked the new window'))
  return new Promise<void>((resolve, reject) => {
    const reply = (step: Message['step'], message?: string) => page.postMessage({ kind: KIND, step, app, message } satisfies Message, address.origin)
    const watch = setInterval(() => {
      if (page.closed) finish(() => reject(new Error('Nothing was sent. If the other window shows the app, close it. Then press “Open the public copy” again')))
      else reply('ready')
    }, 500)
    const finish = (settle: () => void) => {
      clearInterval(watch)
      window.removeEventListener('message', listen)
      settle()
    }
    const listen = (event: MessageEvent) => {
      if (event.source !== page || event.origin !== address.origin || !isMessage(event.data, app) || event.data.step !== 'data') return
      clearInterval(watch)
      save(event.data.data).then(
        () => { reply('received'); finish(resolve) },
        (error: unknown) => {
          const message = error instanceof Error ? error.message : String(error)
          reply('failed', message)
          finish(() => reject(new Error(message)))
        }
      )
    }
    window.addEventListener('message', listen)
  })
}

export const isHandoverPage = () => new URLSearchParams(window.location.search).has('handover')

/** Public side. Resolves with the window that asked, or undefined when nobody did. */
export function waitForRequest(app: string, allowedOrigins: string[]) {
  const opener = window.opener as Window | null
  if (!opener) return Promise.resolve(undefined)
  return new Promise<{ origin: string; send(data: Json): Promise<void> } | undefined>((resolve) => {
    const giveUp = setTimeout(() => finish(undefined), 8_000)
    const finish = (value: Parameters<typeof resolve>[0]) => {
      clearTimeout(giveUp)
      window.removeEventListener('message', listen)
      resolve(value)
    }
    const listen = (event: MessageEvent) => {
      if (event.source !== opener || !allowedOrigins.includes(event.origin) || !isMessage(event.data, app) || event.data.step !== 'ready') return
      finish({
        origin: event.origin,
        send: (data) => new Promise<void>((resolveSent, rejectSent) => {
          const answered = (reply: MessageEvent) => {
            if (reply.source !== opener || reply.origin !== event.origin || !isMessage(reply.data, app) || reply.data.step === 'ready') return
            window.removeEventListener('message', answered)
            if (reply.data.step === 'received') resolveSent()
            else rejectSent(new Error(reply.data.message ?? 'The other window could not save it'))
          }
          window.addEventListener('message', answered)
          opener.postMessage({ kind: KIND, step: 'data', app, data } satisfies Message, event.origin)
        })
      })
    }
    window.addEventListener('message', listen)
  })
}
