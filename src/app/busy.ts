import { whatKeepsTheCube } from '../device/CubeConnection'
import { isPractising } from '../pwa/register'

/** What a download, a restart or anything else that can wait has to wait for. */
export function busyWith() {
  const cube = whatKeepsTheCube()
  if (cube === 'solve') return 'solve'
  return cube || isPractising() ? 'drill' : undefined
}
