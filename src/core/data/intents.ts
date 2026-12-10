import type { IntentDef } from './types';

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
};
