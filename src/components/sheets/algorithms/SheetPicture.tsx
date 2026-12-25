import { artStyleFor, isSlotStyle, slotFrom } from '../../../domain/caseArt'
import type { AlgorithmRecord } from '../../../domain/models'
import type { Arrow } from '../../../sheets/algorithmArrows'
import { LastLayerDiagram, type ColorScheme } from '../../ui/LastLayerDiagram'
import { SlotDiagram } from '../../ui/SlotDiagram'

export function SheetPicture({ record, scheme, arrows, size, label }: { record: AlgorithmRecord; scheme: ColorScheme; arrows?: Arrow[]; size: number; label: string }) {
  const style = artStyleFor(record.set) ?? 'full'
  const shared = { setup: record.setup, style, scheme, size, label }
  return isSlotStyle(style) ? <SlotDiagram {...shared} slot={slotFrom(record.orientations[0])} /> : <LastLayerDiagram {...shared} arrows={arrows} />
}
