// Dữ liệu điểm gặp chỉ dùng cho test (T-056). Không nằm trong `ENCOUNTERS` dùng thật của game.
import { ENCOUNTERS } from '../../src/core/data/encounters';
import { GAME_DATA, type GameData } from '../../src/core/data/game-data';
import type { EncounterDef } from '../../src/core/data/types';

/**
 * Bài cân bằng (Nấm Ô Lv. 2 thắng Cú một mình): Cú 36 HP, không thuần hóa.
 * `anchorId` mượn vật neo `gap-nam-o` của Lối Rễ để test lệnh StartEncounter qua được kiểm vật neo.
 */
export const CU_LA_BAN_THU: EncounterDef = {
  id: 'cu-la-ban-thu', speciesId: 'cu-la-ban', regionId: 'loi-re', anchorId: 'gap-nam-o',
  enemyHp: 36, intentLoop: ENCOUNTERS['gap-cu-la-ban']!.intentLoop, tameable: false, requiresFlags: [],
};

/** `GAME_DATA` thêm các điểm gặp của test. */
export const TEST_DATA: GameData = {
  ...GAME_DATA,
  encounters: { ...GAME_DATA.encounters, [CU_LA_BAN_THU.id]: CU_LA_BAN_THU },
};
