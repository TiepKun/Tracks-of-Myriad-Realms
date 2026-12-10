// Kiểu tạm theo docs/ARCHITECTURE.md mục 4.
// TODO: thay bằng import từ src/core khi việc tạo kiểu thật (M2) xong; xóa file này lúc đó.
import type { PetUid, SpeciesId } from '../../src/core/ids';

export type Slot = 0 | 1 | 2;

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

export interface PetInstance {
  uid: PetUid;
  speciesId: SpeciesId;
  level: number;
  hp: number;
  bond: number;
  isLoan: boolean;
}
