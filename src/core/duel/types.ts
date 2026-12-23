import type { EncounterId, PetUid, SpeciesId } from '../ids';
import type { EnemyVariant } from '../data/types';
import type { Fighter } from '../combat/types';

/** T-158. Địch trong trận 1v1. Địch ra lần lượt theo thứ tự `foes`. */
export interface DuelFoe {
  speciesId: SpeciesId;
  variant: EnemyVariant;
  hp: number;
  maxHp: number;
  loopIndex: number;
  /** Ý định đã báo cho lượt này. Đánh vào pet đang đứng sân lúc địch ra đòn, kể cả pet vừa đổi vào. */
  intentId: string;
  playerDamagePct: number;
  exposedPct: number;
  /** Số lượt còn lộ điểm yếu do vỡ giáp. */
  exposedTurns: number;
  armor?: number;
  phase?: 1 | 2;
}

/** `chon-pet`: pet đang đấu vừa gục, chờ người chơi đưa pet khác vào. */
export type DuelPhase = 'lap-lenh' | 'chon-pet' | 'thang' | 'thua';

export interface DuelState {
  encounterId: EncounterId;
  /** Tăng 1 sau mỗi lệnh được nhận, để từ chối lệnh gửi lặp. */
  turn: number;
  phase: DuelPhase;
  /** Pet mang vào trận (tối đa 3), theo thứ tự người chơi chọn. */
  team: PetUid[];
  active: PetUid;
  fighters: Record<PetUid, Fighter>;
  foes: DuelFoe[];
  /** Địch đang đấu. */
  foeIndex: number;
  /** Số lượt gai bám sân còn lại (0 = không có gai). */
  spikes: number;
}

export type DuelCommand =
  | { kind: 'danh-thuong' }
  | { kind: 'ky-nang' }
  | { kind: 'phong-thu' }
  /** Đổi pet lúc `lap-lenh` (mất lượt), hoặc đưa pet thay vào lúc `chon-pet`. */
  | { kind: 'doi-pet'; uid: PetUid };

export interface DuelPlan { turn: number; command: DuelCommand }

export type DuelEvent =
  | { kind: 'doi-pet'; fromUid: PetUid; toUid: PetUid; reason: 'lenh' | 'thay-pet-guc' }
  | { kind: 'gai-dam'; uid: PetUid; damage: number; hp: number }
  | { kind: 'gai-dat'; turns: number }
  | { kind: 'gai-het' }
  | {
      kind: 'pet-danh'; uid: PetUid; foeIndex: number; via: 'danh-thuong' | 'ky-nang';
      damage: number; foeHp: number; focus: number; elementCounter: boolean;
    }
  | { kind: 'pet-phong-thu'; uid: PetUid; via: 'phong-thu' | 'ky-nang'; reductionPct: number; reflect: number; focus: number }
  | { kind: 'mat-giap'; foeIndex: number; armor: number }
  | { kind: 'vo-giap'; foeIndex: number }
  | { kind: 'doi-giai-doan'; foeIndex: number; armor: number }
  | { kind: 'dich-chuan-bi'; foeIndex: number; intentId: string }
  | { kind: 'dich-choang'; foeIndex: number }
  | { kind: 'dich-danh'; foeIndex: number; intentId: string; uid: PetUid; reductionPct: number; damage: number; hp: number }
  /** Đòn diện rộng chạm pet trên ghế. */
  | { kind: 'cham-ghe'; foeIndex: number; intentId: string; uid: PetUid; damage: number; hp: number }
  | { kind: 'phan-don'; foeIndex: number; uid: PetUid; damage: number; foeHp: number }
  | { kind: 'hieu-ung'; foeIndex: number; effect: 'giam-sat-thuong-nguoi-choi' | 'lo-diem-yeu'; pct: number }
  | { kind: 'pet-guc'; uid: PetUid }
  | { kind: 'dich-guc'; foeIndex: number }
  | { kind: 'dich-vao'; foeIndex: number }
  | { kind: 'y-dinh-moi'; foeIndex: number; intentId: string }
  | { kind: 'thang' }
  | { kind: 'thua' };

export type DuelResult = { ok: true; duel: DuelState; events: DuelEvent[] } | { ok: false; reason: string };
export type CreateDuelResult = { ok: true; duel: DuelState } | { ok: false; reason: string };
