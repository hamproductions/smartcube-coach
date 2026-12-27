import type { ComponentType } from 'react'
import { BlindfoldTrainer } from './Blindfold'
import { CaseListTrainer, NameTheCaseTrainer } from './CaseTools'
import { ChecklistTrainer } from './Checklist'
import { CrossGoalTrainer } from './CrossGoal'
import { CrossPlanTrainer } from './CrossPlan'
import { EdgeOrientationTrainer } from './EdgeOrientation'
import { FreePairTrainer } from './FreePair'
import { HiddenColoursTrainer } from './HiddenColours'
import { PacerTrainer } from './Pacer'
import { PairTrackingTrainer } from './PairTracking'
import { PieceTrackingTrainer } from './PieceTracking'
import { TimeAttackTrainer } from './TimeAttack'

export const TRAINER_VIEWS: Record<string, ComponentType> = {
  'cross-goal': CrossGoalTrainer,
  'cross-plan': CrossPlanTrainer,
  'free-pair': FreePairTrainer,
  'name-the-case': NameTheCaseTrainer,
  'case-list': CaseListTrainer,
  'time-attack': TimeAttackTrainer,
  'pair-tracking': PairTrackingTrainer,
  'piece-tracking': PieceTrackingTrainer,
  'edge-orientation': EdgeOrientationTrainer,
  'hidden-colours': HiddenColoursTrainer,
  pacer: PacerTrainer,
  checklist: ChecklistTrainer,
  blindfold: BlindfoldTrainer
}
