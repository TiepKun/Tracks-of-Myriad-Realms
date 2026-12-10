import type { SkillDef } from './types';

export const SKILLS: Record<string, SkillDef> = {
  'tia-den': { id: 'tia-den', name: 'Tia Đèn', focusCost: 1, kind: 'damage', powerByLevel: [10] },
  'tan-che': { id: 'tan-che', name: 'Tán Che', focusCost: 1, kind: 'guard', reductionPctByLevel: [50, 75] },
  'vo-xoan': {
    id: 'vo-xoan', name: 'Vỏ Xoắn', focusCost: 1, kind: 'guard',
    reductionPctByLevel: [50, 50], reflectByLevel: [4, 6],
  },
  'kim-xoay': { id: 'kim-xoay', name: 'Kim Xoáy', focusCost: 1, kind: 'damage', powerByLevel: [12, 15] },
};
