import type { DungeonId, EncounterId, SpeciesId } from '../ids';
import { DUNGEONS, type DungeonDef } from './dungeons';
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
  /** Hang và phòng (M6, T-136): bản lưu đối chiếu `DungeonProgress` với bảng này. */
  dungeons: Readonly<Record<DungeonId, DungeonDef>>;
}

/** Bảng dữ liệu thật của game. */
export const GAME_DATA: GameData = {
  species: SPECIES,
  skills: SKILLS,
  intents: INTENTS,
  encounters: ENCOUNTERS,
  tamings: TAMINGS,
  hunts: HUNTS,
  dungeons: DUNGEONS,
};
