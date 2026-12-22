import { ROOM_HRG_CUA_RE, ROOM_HRG_HANH_LANG, ROOM_HRG_LONG_RE, ROOM_HRG_LOI_GAI } from './dungeons';
import type { EncounterDef } from './types';

// T-134. Điểm gặp tạm của Hang Rễ Gai (docs/design/M6-hang-re-gai.md §2 và §3.7) để test luật nhiều địch, Ô Gai,
// hệ khắc và Giáp Gai. T-137 dựng phòng, vật neo `anchorId` và cân bằng boss (HP 250).
// `regionId` của trận hang là id phòng trong `DUNGEONS` (id vùng của phòng = id phòng, T-147 G1).
// Quái Nhiễm Gai lấy HP loài gốc ×120/100. Quái Nhiễm Gai và boss không thuần hóa được. Bật `elementCounter`.

const NAM_O_NG = {
  speciesId: 'nam-o', variant: 'nhiem-gai' as const, hp: 36, intentLoop: ['bao-tu-gai', 'xoe-tan', 'hat-bao-tu'],
};
const BO_DEN_NG = {
  speciesId: 'bo-den', variant: 'nhiem-gai' as const, hp: 38, intentLoop: ['tia-gai', 'quet-sang-gai', 'lang-gio'],
};

/** HP boss Mẹ Rễ Ngược (T-137 cân bằng). Loài `me-re-nguoc` dùng cùng số. */
export const BOSS_HP = 250;

export const HANG_ENCOUNTERS: Record<string, EncounterDef> = {
  // Phòng 1 · Cửa Rễ: hai Nấm Ô Nhiễm Gai ở ô trái và phải.
  'hang-cua-re': {
    id: 'hang-cua-re', speciesId: 'nam-o', regionId: ROOM_HRG_CUA_RE, anchorId: 'gap-hang-cua-re',
    enemyHp: 36, intentLoop: NAM_O_NG.intentLoop, tameable: false, requiresFlags: [], elementCounter: true,
    enemies: [NAM_O_NG, null, NAM_O_NG],
  },
  // Phòng 2 · Lõi Gai: một Lõi không đánh, mỗi vòng đặt Ô Gai.
  'hang-loi-gai': {
    id: 'hang-loi-gai', speciesId: 'loi-gai', regionId: ROOM_HRG_LOI_GAI, anchorId: 'gap-hang-loi-gai',
    enemyHp: 24, intentLoop: ['gai-o-trai', 'gai-o-giua', 'gai-o-phai'], tameable: false, requiresFlags: [],
    elementCounter: true,
    enemies: [null, {
      speciesId: 'loi-gai', variant: 'nhiem-gai', hp: 24, armor: 0, intentLoop: ['gai-o-trai', 'gai-o-giua', 'gai-o-phai'],
    }, null],
  },
  // Phòng 3 · Hành Lang Gai: Bọ Đèn NG, Nấm Ô NG, Bọ Đèn NG.
  'hang-hanh-lang': {
    id: 'hang-hanh-lang', speciesId: 'bo-den', regionId: ROOM_HRG_HANH_LANG, anchorId: 'gap-hang-hanh-lang',
    enemyHp: 38, intentLoop: BO_DEN_NG.intentLoop, tameable: false, requiresFlags: [], elementCounter: true,
    enemies: [BO_DEN_NG, NAM_O_NG, BO_DEN_NG],
  },
  // Phòng 5 · Lòng Rễ: Mẹ Rễ Ngược (hệ Đá), hai mảnh giáp, hai giai đoạn. T-137 cân bằng: HP 120 → 250 (đặc tả ghi
  // 120 là số tạm) để đội Nấm Ô Lv. 2 + Cú Lv. 1 + Ốc Lv. 1 thắng trong 8–12 vòng; ý định giữ số của T-134
  // (Rước Rễ 8, Đập Rễ 14, Quét Rễ 10 cả hàng). Kiểm bằng tests/combat/t137-balance.test.ts.
  'hang-me-re': {
    id: 'hang-me-re', speciesId: 'me-re-nguoc', regionId: ROOM_HRG_LONG_RE, anchorId: 'gap-hang-me-re',
    enemyHp: BOSS_HP, intentLoop: ['ruoc-re', 'gai-tran', 'dap-re'], tameable: false, requiresFlags: [],
    elementCounter: true,
    enemies: [null, {
      speciesId: 'me-re-nguoc', variant: 'boss', hp: BOSS_HP, armor: 2,
      intentLoop: ['ruoc-re', 'gai-tran', 'dap-re'],
      phase2IntentLoop: ['quet-re', 'gai-tran', 'dap-re'],
    }, null],
  },
};
