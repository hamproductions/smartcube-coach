import { registerPlugin } from '@capacitor/core'
import type { Shell } from './updates'

export const shell = registerPlugin<Shell>('Updates')

export const handOver = registerPlugin<{
  save(options: { name: string; text: string; type: string }): Promise<unknown>
  print(options: { name: string }): Promise<unknown>
}>('HandOver')
