import { setSharedScramble, subscribeCapture } from '../../../../src/device/CubeConnection'
import stream from '../../shared/stream.json'
import { benchLink, whenLocated } from './bench'
import { installWebBluetooth } from '../../../../phone/src/webBluetooth'

installWebBluetooth(benchLink)
location.hash = '#/solve'
await import('../../../../src/main')

const button = (label: string) => [...document.querySelectorAll('button')].find((item) => item.textContent?.trim() === label)
const statuses = ((globalThis as unknown as { benchStatuses: string[] }).benchStatuses = [])
subscribeCapture((snapshot) => { if (statuses.at(-1) !== snapshot.status) statuses.push(snapshot.status) })
void whenLocated(async () => {
  while (!button('Connect cube')) await new Promise((resolve) => setTimeout(resolve, 100))
  await setSharedScramble(stream.scramble)
  button('Connect cube')?.click()
  const pin = setInterval(() => { if (!button('Connect cube')) { clearInterval(pin); void setSharedScramble(stream.scramble) } }, 20)
})
