export { GAME_DATA } from '../data/game-data';
export { createBattle } from './create';
export { announceIntent, isSlotAlive } from './intent';
export { resolveRound } from './resolve';
export type {
  BattleEnemy, BattleEvent, BattleIntent, BattlePhase, BattleState, CombatPet, CreateBattleResult,
  Fighter, GameData, PetCommand, ResolveResult, RoundPlan, Slot,
} from './types';
