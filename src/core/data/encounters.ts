import type { EncounterDef } from './types';

const CU_LOOP = ['lang-gio', 'vo-canh', 'gio-quat'];

export const ENCOUNTERS: Record<string, EncounterDef> = {
  'gap-nam-o': {
    id: 'gap-nam-o', speciesId: 'nam-o', regionId: 'loi-re', anchorId: 'gap-nam-o',
    enemyHp: 30, intentLoop: ['xoe-tan', 'hat-bao-tu'], tameable: true, requiresFlags: [],
  },
  // TODO M4: chuyển sang vùng Đài Quan Sát thật; regionId và anchorId hiện là tạm.
  'gap-cu-la-ban': {
    id: 'gap-cu-la-ban', speciesId: 'cu-la-ban', regionId: 'loi-re', anchorId: 'dai-quan-sat',
    enemyHp: 72, intentLoop: CU_LOOP, tameable: true, requiresFlags: [],
  },
  // Chỉ dùng cho bài cân bằng (Nấm Ô Lv. 2 thắng Cú một mình): Cú 36 HP, không thuần hóa.
  'cu-la-ban-thu': {
    id: 'cu-la-ban-thu', speciesId: 'cu-la-ban', regionId: 'loi-re', anchorId: 'dai-quan-sat',
    enemyHp: 36, intentLoop: CU_LOOP, tameable: false, requiresFlags: [],
  },
  // TODO M5: chuyển sang vùng của Ốc Bậc Thang; regionId và anchorId hiện là tạm.
  'gap-oc': {
    id: 'gap-oc', speciesId: 'oc-bac-thang', regionId: 'loi-re', anchorId: 'gap-oc',
    enemyHp: 38, intentLoop: ['gom-suc', 'quet-vo', 'huc-vo'], tameable: true, requiresFlags: [],
  },
};
