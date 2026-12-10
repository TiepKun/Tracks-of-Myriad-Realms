import type { EncounterId, RegionId, SpeciesId } from '../ids';

// Hợp đồng: docs/ARCHITECTURE.md mục 4. Đặt trong data/ vì đây là kiểu của dữ liệu tĩnh;
// state/types.ts chỉ chứa kiểu trạng thái chơi.
export type Slot = 0 | 1 | 2; // trái, giữa, phải

export interface SkillDef {
  id: string;
  name: string;
  focusCost: 1;
  kind: 'damage' | 'guard';
  powerByLevel?: number[];
  reductionPctByLevel?: number[];
  reflectByLevel?: number[];
}

export interface SpeciesDef {
  id: SpeciesId;
  name: string;
  hpByLevel: number[];
  basicPower: number;
  skillId: string;
  fieldAbilityId?: string;
  modelId: string;
  tamingId?: string;
}

export interface IntentDef {
  id: string;
  name: string;
  power: number;
  preferSlot: Slot | null;
  effect?: 'player-damage-50-next-round';
  exposesOnBlocked?: number;
}

export interface EncounterDef {
  id: EncounterId;
  speciesId: SpeciesId;
  regionId: RegionId;
  anchorId: string;
  enemyHp: number;
  intentLoop: string[];
  tameable: boolean;
  requiresFlags: string[];
}

export interface TamingActionDef {
  id: string;
  label: string;
  correct: boolean;
  /** Phản hồi hiển thị khi chọn; với cách sai là gợi ý cập nhật. */
  feedback: string;
}

/** Cảnh thuần hóa: GDD-NARRATIVE mục 06. Đúng 3 hành động, đúng 1 hành động `correct`. */
export interface TamingDef {
  id: string;
  speciesId: SpeciesId;
  /** Tín hiệu người chơi đọc được. */
  signal: string;
  actions: TamingActionDef[];
  /** Gợi ý thêm cho nghề Chăm thú (`cham-thu`) trước khi chọn. */
  callingHint: string;
  successText: string;
}
