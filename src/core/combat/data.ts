import { ENCOUNTERS } from '../data/encounters';
import { INTENTS } from '../data/intents';
import { SKILLS } from '../data/skills';
import { SPECIES } from '../data/species';
import type { GameData } from './types';

/** Bảng dữ liệu thật của game, gộp thành `GameData` để truyền vào `createBattle` và `resolveRound`. */
export const GAME_DATA: GameData = {
  species: SPECIES,
  skills: SKILLS,
  intents: INTENTS,
  encounters: ENCOUNTERS,
};
