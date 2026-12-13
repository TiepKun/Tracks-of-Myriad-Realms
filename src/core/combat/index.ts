export { GAME_DATA } from '../data/game-data';
export { createBattle } from './create';
export { announceIntent, CHOANG_INTENT_ID, intentSlots, isSlotAlive, livingEnemySlots } from './intent';
export { resolveRound } from './resolve';
export type {
  BattleEvent, BattleIntent, BattlePhase, BattleState, CombatPet, CreateBattleResult, EnemyCombatant,
  EnemySlots, Fighter, GameData, PetCommand, ResolveResult, RoundPlan, Slot,
} from './types';
