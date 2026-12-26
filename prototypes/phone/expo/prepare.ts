import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { instrument } from '../shared/instrument'

const here = (path: string) => new URL(path, import.meta.url)
mkdirSync(here('./generated'), { recursive: true })
writeFileSync(here('./generated/CubeRenderer.ts'), `// @ts-nocheck\n${instrument(readFileSync(here('../../../src/components/cube/CubeRenderer.ts'), 'utf8'), 'native')}`)
