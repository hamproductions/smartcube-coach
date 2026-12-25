import { css } from 'styled-system/css'
import { stageTitle } from '../../domain/caseTitle'
import type { StageRecord } from '../../domain/models'
import { DASH } from '../ui/Page'

export const secs = (ms?: number) => ms === undefined ? DASH : (ms / 1000).toFixed(2)
export const smallLabel = css({ fontSize: 'sm', color: 'inkVariant' })
export const stageMs = (stage: StageRecord) => stage.recognitionMs === undefined && stage.executionMs === undefined ? undefined : (stage.recognitionMs ?? 0) + (stage.executionMs ?? 0)
export const slotLabel = (stage: StageRecord) => stageTitle(stage.name)

export function Swatch({ colours }: { colours?: Array<{ name: string; hex: string }> }) {
  if (!colours?.length) return null
  return (
    <span aria-hidden title={colours.map((colour) => colour.name).join('/')} className={css({ w: '3.5', h: '3.5', borderRadius: '3px', flexShrink: '0', overflow: 'hidden', display: 'inline-block' })}
      style={{ background: colours.length > 1 ? `linear-gradient(135deg, ${colours[0].hex} 50%, ${colours[1].hex} 50%)` : colours[0].hex }} />
  )
}
