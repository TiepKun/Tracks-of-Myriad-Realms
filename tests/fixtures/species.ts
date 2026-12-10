// Dữ liệu thử khớp bảng "Dữ liệu cân bằng ban đầu" (GDD-NARRATIVE mục 06).
import type { IntentDef, SkillDef, SpeciesDef } from './types';

export const SKILLS: Record<string, SkillDef> = {
  'tan-che': { id: 'tan-che', name: 'Tán Che', focusCost: 1, kind: 'guard', reductionPctByLevel: [50, 75] },
  'tia-den': { id: 'tia-den', name: 'Tia Đèn', focusCost: 1, kind: 'damage', powerByLevel: [10] },
  'kim-xoay': { id: 'kim-xoay', name: 'Kim Xoáy', focusCost: 1, kind: 'damage', powerByLevel: [12, 15] },
};

export const SPECIES: Record<string, SpeciesDef> = {
  'nam-o': {
    id: 'nam-o', name: 'Nấm Ô', hpByLevel: [30, 36], basicPower: 6,
    skillId: 'tan-che', fieldAbilityId: 'che-mua', modelId: 'nam-o',
  },
  'bo-den': {
    id: 'bo-den', name: 'Bọ Đèn', hpByLevel: [32], basicPower: 7,
    skillId: 'tia-den', modelId: 'bo-den',
  },
  'cu-la-ban': {
    id: 'cu-la-ban', name: 'Cú La Bàn', hpByLevel: [36, 42], basicPower: 8,
    skillId: 'kim-xoay', fieldAbilityId: 'chi-cong', modelId: 'cu-la-ban',
  },
};

export const INTENTS: Record<string, IntentDef> = {
  'lang-gio': { id: 'lang-gio', name: 'Lắng Gió', power: 0, preferSlot: null },
  'vo-canh': { id: 'vo-canh', name: 'Vỗ Cánh', power: 6, preferSlot: 1 },
  'gio-quat': { id: 'gio-quat', name: 'Gió Quặt', power: 12, preferSlot: 1 },
};

/** Vòng ý định của Cú La Bàn khi là đối thủ, preferSlot giữa. */
export const CU_LA_BAN_INTENT_LOOP: string[] = ['lang-gio', 'vo-canh', 'gio-quat'];
