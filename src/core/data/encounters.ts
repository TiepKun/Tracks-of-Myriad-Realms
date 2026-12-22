import { HANG_ENCOUNTERS } from './hang-re-gai';
import type { EncounterDef } from './types';

const CU_LOOP = ['lang-gio', 'vo-canh', 'gio-quat'];

export const ENCOUNTERS: Record<string, EncounterDef> = {
  'gap-nam-o': {
    id: 'gap-nam-o', speciesId: 'nam-o', regionId: 'loi-re', anchorId: 'gap-nam-o',
    enemyHp: 30, intentLoop: ['xoe-tan', 'hat-bao-tu'], tameable: true, requiresFlags: [],
  },
  // T-079: điểm gặp ở Bãi Đá Chỉ Phương, cùng điểm cho dấu mờ và dấu rõ.
  'gap-cu-la-ban': {
    id: 'gap-cu-la-ban', speciesId: 'cu-la-ban', regionId: 'bai-da-chi-phuong', anchorId: 'gap-cu-la-ban',
    enemyHp: 72, intentLoop: CU_LOOP, tameable: true, requiresFlags: [],
  },
  // T-154: điểm gặp Ốc ở hốc rễ góc vách đông Lối Rễ, trên lối sau luồng mưa (vật neo `gap-oc` cần cờ mo-luong-mua).
  'gap-oc': {
    id: 'gap-oc', speciesId: 'oc-bac-thang', regionId: 'loi-re', anchorId: 'gap-oc',
    enemyHp: 38, intentLoop: ['gom-suc', 'quet-vo', 'huc-vo'], tameable: true, requiresFlags: [],
  },
  ...HANG_ENCOUNTERS, // T-134: điểm gặp tạm của Hang Rễ Gai, T-137 dựng phòng
};
