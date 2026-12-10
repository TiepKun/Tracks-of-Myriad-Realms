import type { EncounterId, PetUid, SpeciesId } from '../ids';
import type { EncounterDef, IntentDef, SkillDef, Slot, SpeciesDef } from '../data/types';

// Hợp đồng: docs/ARCHITECTURE.md mục 6. Mọi số là số nguyên; phần trăm viết dạng 50 (không phải 0.5).
export type { Slot } from '../data/types';

/** Các bảng dữ liệu tĩnh mà luật combat đọc. Truyền qua tham số để test thay được. */
export interface GameData {
  species: Readonly<Record<SpeciesId, SpeciesDef>>;
  skills: Readonly<Record<string, SkillDef>>;
  intents: Readonly<Record<string, IntentDef>>;
  encounters: Readonly<Record<EncounterId, EncounterDef>>;
}

/** Phần tối thiểu của một pet mà combat cần để vào trận. `PetInstance` (state/types) thỏa cấu trúc này. */
export interface CombatPet {
  uid: PetUid;
  speciesId: SpeciesId;
  level: number;
  hp: number;
}

/**
 * Pet trong trận. So với hợp đồng mục 6 thêm `speciesId` và `level`: resolveRound cần chúng để tra
 * `basicPower`, kỹ năng và bảng theo cấp mà không phải nhận thêm sổ pet.
 */
export interface Fighter {
  speciesId: SpeciesId;
  level: number;
  hp: number;
  maxHp: number;
  focus: 0 | 1 | 2;
}

export interface BattleEnemy {
  speciesId: SpeciesId;
  hp: number;
  maxHp: number;
  loopIndex: number;
  /** 100 thường, 50 sau Xòe Tán. */
  playerDamagePct: number;
  /** 100 thường, 150 sau Húc Vỏ bị chặn. */
  exposedPct: number;
}

export interface BattleIntent {
  intentId: string;
  /** null khi ý định không nhắm ô (preferSlot null). Đã khóa lúc công bố. */
  targetSlot: Slot | null;
}

export type BattlePhase = 'lap-lenh' | 'thang' | 'thua';

export interface BattleState {
  encounterId: EncounterId;
  round: number;
  phase: BattlePhase;
  slots: [PetUid | null, PetUid | null, PetUid | null];
  fighters: Record<PetUid, Fighter>;
  enemy: BattleEnemy;
  intent: BattleIntent;
}

export type PetCommand =
  | { kind: 'danh-thuong' }
  | { kind: 'ky-nang' }
  | { kind: 'phong-thu' }
  | { kind: 'doi-cho'; withSlot: Slot };

export interface RoundPlan {
  round: number;
  commands: Record<PetUid, PetCommand>;
}

/** Sự kiện chỉ mang dữ liệu; lời tiếng Việt do tầng UI dựng. `slot` là ô sau hoán đổi. */
export type BattleEvent =
  | { kind: 'doi-cho'; initiatorUid: PetUid; partnerUid: PetUid; fromSlot: Slot; toSlot: Slot }
  | {
      kind: 'pet-danh'; uid: PetUid; slot: Slot; via: 'danh-thuong' | 'ky-nang';
      damage: number; enemyHp: number; focus: number;
    }
  | {
      kind: 'pet-phong-thu'; uid: PetUid; slot: Slot; via: 'phong-thu' | 'ky-nang';
      reductionPct: number; reflect: number; focus: number;
    }
  | { kind: 'dich-chuan-bi'; intentId: string }
  | {
      kind: 'dich-danh'; intentId: string; uid: PetUid; slot: Slot;
      power: number; reductionPct: number; damage: number; hp: number;
    }
  | { kind: 'truot'; intentId: string; slot: Slot }
  | { kind: 'hieu-ung'; intentId: string; effect: 'giam-sat-thuong-nguoi-choi' | 'lo-diem-yeu'; pct: number }
  | { kind: 'phan-don'; uid: PetUid; slot: Slot; damage: number; enemyHp: number }
  | { kind: 'pet-guc'; uid: PetUid; slot: Slot }
  | { kind: 'dich-guc' }
  | { kind: 'thang' }
  | { kind: 'thua' }
  | { kind: 'y-dinh-moi'; round: number; intentId: string; targetSlot: Slot | null; loopIndex: number };

export type ResolveResult =
  | { ok: true; battle: BattleState; events: BattleEvent[] }
  | { ok: false; reason: string };

export type CreateBattleResult =
  | { ok: true; battle: BattleState }
  | { ok: false; reason: string };
