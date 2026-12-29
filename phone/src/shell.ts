import { registerPlugin } from '@capacitor/core'
import type { Shell } from './updates'

export const shell = registerPlugin<Shell>('Updates')
