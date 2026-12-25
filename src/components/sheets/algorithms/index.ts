import { createElement, type ComponentType } from 'react'
import type { AlgorithmSheetId } from '../../../sheets/algorithmGroups'
import { AlgorithmSheet } from './AlgorithmSheet'

const IDS: AlgorithmSheetId[] = ['pll', 'oll', 'f2l', 'coll', 'winter']

export const ALGORITHM_SHEETS: Record<string, ComponentType> = Object.fromEntries(IDS.map((id) => [id, () => createElement(AlgorithmSheet, { id, key: id })]))
