import type { EncounterId, SpeciesId } from '../ids';
import { ENCOUNTERS } from './encounters';
import { INTENTS } from './intents';
import { SKILLS } from './skills';
import { SPECIES } from './species';
import { TAMINGS } from './taming';
import { HUNTS, type HuntDef } from './traces';
import type { EncounterDef, IntentDef, SkillDef, SpeciesDef, TamingDef } from './types';

/** Các bảng dữ liệu tĩnh mà luật combat và thuần hóa đọc. Truyền qua tham số để test thay được. */
export interface GameData {
  species: Readonly<Record<SpeciesId, SpeciesDef>>;
  skills: Readonly<Record<string, SkillDef>>;
  intents: Readonly<Record<string, IntentDef>>;
  encounters: Readonly<Record<EncounterId, EncounterDef>>;
  tamings: Readonly<Record<string, TamingDef>>;
  /** Cuộc săn của Đài Dò Vết (T-078). */
  hunts: Readonly<Record<string, HuntDef>>;
}

/** Bảng dữ liệu thật của game. */
export const GAME_DATA: GameData = {
  species: SPECIES,
  skills: SKILLS,
  intents: INTENTS,
  encounters: ENCOUNTERS,
  tamings: TAMINGS,
  hunts: HUNTS,
};
