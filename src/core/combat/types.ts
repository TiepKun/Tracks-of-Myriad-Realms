import type { EncounterId, PetUid, SpeciesId } from '../ids';
import type { GameData } from '../data/game-data';
import type { EnemyVariant, Slot } from '../data/types';

// Hợp đồng: docs/ARCHITECTURE.md mục 6. Mọi số là số nguyên; phần trăm viết dạng 50 (không phải 0.5).
export type { Slot } from '../data/types';

/** `GameData` sống ở `core/data/game-data.ts`; xuất lại ở đây để mã combat cũ không phải đổi import. */
export type { GameData };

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

export interface BattleIntent {
  intentId: string;
  /** null khi ý định không nhắm ô (preferSlot null). Đã khóa lúc công bố. Với ý định diện rộng là ô ưu tiên. */
  targetSlot: Slot | null;
  /** Chỉ có khi ý định diện rộng (`hai-o`, `ca-hang`): các ô đã khóa, tăng dần. Ý định một ô không có trường này. */
  targetSlots?: Slot[];
}

/** Địch trong trận (M6 §3.1). Ô địch: 0 trái, 1 giữa, 2 phải. */
export interface EnemyCombatant {
  speciesId: SpeciesId;
  variant: EnemyVariant;
  hp: number;
  maxHp: number;
  loopIndex: number;
  /** 100 thường, 50 sau Xòe Tán. */
  playerDamagePct: number;
  /** 100 thường, 150 sau Húc Vỏ bị chặn hoặc sau khi vỡ giáp. */
  exposedPct: number;
  /** Ý định đã khóa cho vòng này. */
  intent: BattleIntent;
  /** Số mảnh Giáp Gai còn lại; chỉ có ở địch có giáp. */
  armor?: number;
  /** Giai đoạn; chỉ có ở địch có hai giai đoạn. */
  phase?: 1 | 2;
  /** Số vòng còn lại (kể cả vòng đang chạy) địch chịu ×150 do vỡ giáp; chỉ có ở địch có giáp. */
  exposedRounds?: number;
}

export type BattlePhase = 'lap-lenh' | 'thang' | 'thua';

export type EnemySlots = [EnemyCombatant | null, EnemyCombatant | null, EnemyCombatant | null];

export interface BattleState {
  encounterId: EncounterId;
  round: number;
  phase: BattlePhase;
  slots: [PetUid | null, PetUid | null, PetUid | null];
  fighters: Record<PetUid, Fighter>;
  /** Ba ô địch trái, giữa, phải. Địch gục giữ nguyên ở ô với `hp` 0 cho tới hết trận. Trận một địch: ô giữa. */
  enemies: EnemySlots;
  /** Số vòng Ô Gai còn lại trên từng ô ta (0 = không có gai). */
  spikes: Record<Slot, number>;
}

export type PetCommand =
  | { kind: 'danh-thuong'; targetEnemySlot?: Slot }
  | { kind: 'ky-nang'; targetEnemySlot?: Slot }
  | { kind: 'phong-thu' }
  | { kind: 'doi-cho'; withSlot: Slot };

export interface RoundPlan {
  round: number;
  commands: Record<PetUid, PetCommand>;
}

/**
 * Sự kiện chỉ mang dữ liệu; lời tiếng Việt do tầng UI dựng. `slot` là ô ta sau hoán đổi, `enemySlot` là ô địch.
 */
export type BattleEvent =
  | { kind: 'doi-cho'; initiatorUid: PetUid; partnerUid: PetUid; fromSlot: Slot; toSlot: Slot }
  | { kind: 'o-gai-dam'; uid: PetUid; slot: Slot; damage: number; hp: number }
  | { kind: 'o-gai-het'; slot: Slot }
  | { kind: 'o-gai-dat'; enemySlot: Slot; slot: Slot; rounds: number }
  | { kind: 'doi-muc-tieu'; uid: PetUid; slot: Slot; fromEnemySlot: Slot; toEnemySlot: Slot }
  | {
      kind: 'pet-danh'; uid: PetUid; slot: Slot; enemySlot: Slot; via: 'danh-thuong' | 'ky-nang';
      damage: number; enemyHp: number; focus: number;
      /** Chỉ có (true) khi đòn khắc hệ địch và đã nhân ×150. */
      elementCounter?: true;
    }
  | { kind: 'mat-giap'; enemySlot: Slot; armor: number }
  | { kind: 'vo-giap'; enemySlot: Slot }
  | { kind: 'doi-giai-doan'; enemySlot: Slot; phase: 2; armor: number }
  | {
      kind: 'pet-phong-thu'; uid: PetUid; slot: Slot; via: 'phong-thu' | 'ky-nang';
      reductionPct: number; reflect: number; focus: number;
    }
  | { kind: 'dich-chuan-bi'; enemySlot: Slot; intentId: string }
  | { kind: 'dich-choang'; enemySlot: Slot }
  | {
      kind: 'dich-danh'; enemySlot: Slot; intentId: string; uid: PetUid; slot: Slot;
      power: number; reductionPct: number; damage: number; hp: number;
    }
  | { kind: 'truot'; enemySlot: Slot; intentId: string; slot: Slot }
  | {
      kind: 'hieu-ung'; enemySlot: Slot; intentId: string;
      effect: 'giam-sat-thuong-nguoi-choi' | 'lo-diem-yeu'; pct: number;
    }
  | { kind: 'phan-don'; enemySlot: Slot; uid: PetUid; slot: Slot; damage: number; enemyHp: number }
  | { kind: 'pet-guc'; uid: PetUid; slot: Slot }
  | { kind: 'dich-guc'; enemySlot: Slot }
  | { kind: 'thang' }
  | { kind: 'thua' }
  | {
      kind: 'y-dinh-moi'; enemySlot: Slot; round: number; intentId: string; targetSlot: Slot | null;
      targetSlots?: Slot[]; loopIndex: number;
    };

export type ResolveResult =
  | { ok: true; battle: BattleState; events: BattleEvent[] }
  | { ok: false; reason: string };

export type CreateBattleResult =
  | { ok: true; battle: BattleState }
  | { ok: false; reason: string };
