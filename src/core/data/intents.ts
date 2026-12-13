import type { IntentDef } from './types';

/** Ý định đặc biệt: địch bị choáng (sau khi vỡ giáp, M6 §3.7) không làm gì. */
export const CHOANG_INTENT_ID = 'choang';

// preferSlot 1 = ô giữa.
export const INTENTS: Record<string, IntentDef> = {
  'xoe-tan': { id: 'xoe-tan', name: 'Xòe Tán', power: 0, preferSlot: null, effect: 'player-damage-50-next-round' },
  'hat-bao-tu': { id: 'hat-bao-tu', name: 'Hất Bào Tử', power: 6, preferSlot: 1 },
  'gom-suc': { id: 'gom-suc', name: 'Gom Sức', power: 0, preferSlot: null },
  'quet-vo': { id: 'quet-vo', name: 'Quệt Vỏ', power: 6, preferSlot: 1 },
  'huc-vo': { id: 'huc-vo', name: 'Húc Vỏ', power: 12, preferSlot: 1, exposesOnBlocked: 150 },
  'lang-gio': { id: 'lang-gio', name: 'Lắng Gió', power: 0, preferSlot: null },
  'vo-canh': { id: 'vo-canh', name: 'Vỗ Cánh', power: 6, preferSlot: 1 },
  'gio-quat': { id: 'gio-quat', name: 'Gió Quặt', power: 12, preferSlot: 1 },

  // T-134 (M6 §3.5 và §3.7). Số liệu tạm; T-137 cân bằng.
  // Sau khi vỡ giáp, boss bỏ ý định kế tiếp và đứng yên (không có trong vòng của encounter nào).
  [CHOANG_INTENT_ID]: { id: CHOANG_INTENT_ID, name: 'Choáng', power: 0, preferSlot: null },
  // Nấm Ô Nhiễm Gai: bào tử gai rải hai ô và đặt Ô Gai.
  'bao-tu-gai': { id: 'bao-tu-gai', name: 'Bào Tử Gai', power: 6, preferSlot: 1, area: 'hai-o', effect: 'o-gai' },
  // Bọ Đèn Nhiễm Gai.
  'quet-sang-gai': { id: 'quet-sang-gai', name: 'Quét Sáng Gai', power: 8, preferSlot: 1, area: 'ca-hang' },
  'tia-gai': { id: 'tia-gai', name: 'Tia Gai', power: 10, preferSlot: 0 },
  // Lõi Gai: mỗi vòng đặt Ô Gai lên một ô, quay trái → giữa → phải.
  'gai-o-trai': { id: 'gai-o-trai', name: 'Gai Ô Trái', power: 0, preferSlot: 0, effect: 'o-gai' },
  'gai-o-giua': { id: 'gai-o-giua', name: 'Gai Ô Giữa', power: 0, preferSlot: 1, effect: 'o-gai' },
  'gai-o-phai': { id: 'gai-o-phai', name: 'Gai Ô Phải', power: 0, preferSlot: 2, effect: 'o-gai' },
  // Mẹ Rễ Ngược.
  'ruoc-re': { id: 'ruoc-re', name: 'Rước Rễ', power: 8, preferSlot: 1 },
  'gai-tran': { id: 'gai-tran', name: 'Gai Tràn', power: 0, preferSlot: 1, area: 'hai-o', effect: 'o-gai' },
  'dap-re': { id: 'dap-re', name: 'Đập Rễ', power: 14, preferSlot: 1 },
  'quet-re': { id: 'quet-re', name: 'Quét Rễ', power: 10, preferSlot: 1, area: 'ca-hang' },
};
