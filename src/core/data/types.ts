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

/** Hệ (T-134, M6 §3.6). Vòng khắc: mam › da › hon › di-tinh › gio › mam (xem `data/elements.ts`). */
export type Element = 'mam' | 'da' | 'hon' | 'di-tinh' | 'gio';

/** Dạng của địch trong trận (M6 §3.1). Nhiễm Gai và boss không thuần hóa được. */
export type EnemyVariant = 'thuong' | 'nhiem-gai' | 'boss';

/** Phạm vi ý định địch (M6 §3.4): một ô, hai ô kề, hoặc cả hàng. Mặc định `don`. */
export type IntentArea = 'don' | 'hai-o' | 'ca-hang';

export interface SpeciesDef {
  id: SpeciesId;
  name: string;
  hpByLevel: number[];
  basicPower: number;
  /** Có ở mọi loài pet được. Bỏ trống ở thực thể chỉ làm địch (Lõi Gai, boss). */
  skillId?: string;
  /** Hệ; bỏ trống = không hệ (không khắc, không bị khắc). Dạng Nhiễm Gai giữ hệ loài gốc. */
  element?: Element;
  fieldAbilityId?: string;
  modelId: string;
  tamingId?: string;
}

export interface IntentDef {
  id: string;
  name: string;
  power: number;
  preferSlot: Slot | null;
  effect?: 'player-damage-50-next-round' | 'o-gai';
  exposesOnBlocked?: number;
  /** Mặc định `don`. `hai-o`: ô ưu tiên cùng ô kề phải (ô phải thì lấy ô trái), sát thương 60%. `ca-hang`: ba ô, 40%. */
  area?: IntentArea;
}

/** Một địch trong điểm gặp (M6 §3.1). */
export interface EncounterEnemyDef {
  speciesId: SpeciesId;
  /** Mặc định `thuong`. */
  variant?: EnemyVariant;
  hp: number;
  intentLoop: string[];
  /** Số mảnh Giáp Gai ban đầu và số hồi lại khi đổi giai đoạn. Bỏ trống = không giáp. */
  armor?: number;
  /** Có thì địch có hai giai đoạn: HP ≤ 50% (một lần) chuyển sang vòng ý định này. */
  phase2IntentLoop?: string[];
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
  /**
   * Trận nhiều địch (M6 §3.1): ba ô trái, giữa, phải. Có thì đây là nguồn dựng trận; `speciesId`, `enemyHp`,
   * `intentLoop` ở trên phải khớp địch chính (địch sống đầu tiên từ trái). Bỏ trống = một địch ở ô giữa
   * dựng từ ba trường đó (trận M1–M5).
   */
  enemies?: [EncounterEnemyDef | null, EncounterEnemyDef | null, EncounterEnemyDef | null];
  /** Bật luật hệ khắc ×150 và vỡ giáp cho trận này (M6 §3.6). Mặc định tắt để trận M1–M5 không đổi kết quả. */
  elementCounter?: boolean;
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
