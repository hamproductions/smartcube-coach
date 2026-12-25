import { artStyleFor, isLastSixStyle, isSlotStyle, slotFrom, type ArtStyle } from '../../domain/caseArt'
import { LastLayerDiagram } from './LastLayerDiagram'
import { LastSixDiagram } from './LastSixDiagram'
import { SlotDiagram } from './SlotDiagram'
import { useColourScheme } from './useColourScheme'

export function CasePreview({ setup, set, slot, style: wanted, size = 96, label }: { setup: string; set: string; slot?: string; style?: ArtStyle; size?: number; label?: string }) {
  const style = wanted ?? artStyleFor(set) ?? 'full'
  const scheme = useColourScheme()
  const shared = { setup, size, scheme, label }
  if (isLastSixStyle(style)) return <LastSixDiagram {...shared} orientationOnly={style === 'last-six-flips'} />
  if (isSlotStyle(style)) return <SlotDiagram {...shared} style={style} slot={slotFrom(slot)} />
  return <LastLayerDiagram {...shared} style={style} />
}
