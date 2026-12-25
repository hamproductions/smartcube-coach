import type { Guide } from '../types'
import { crossGuides } from './cross'
import { f2lGuides } from './f2l'
import { lastLayerGuides } from './lastLayer'
import { lookAheadGuides } from './lookAhead'
import { practiceGuides } from './practice'
import { smartCubeGuides } from './smartCube'
import { turningGuides } from './turning'

export const GUIDES: Guide[] = [...crossGuides, ...f2lGuides, ...lookAheadGuides, ...lastLayerGuides, ...turningGuides, ...practiceGuides, ...smartCubeGuides]
