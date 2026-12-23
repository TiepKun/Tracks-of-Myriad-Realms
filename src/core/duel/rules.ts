import type { EnemyVariant, IntentArea } from '../data/types';

/**
 * T-158. Con số và công tắc của luật trận 1v1, gom một chỗ để đổi mà không sửa bộ giải quyết lượt.
 * Người dùng đã chốt: mang 3 pet, mỗi lúc một pet đấu một địch, đổi pet mất lượt (`swapCostsTurn`).
 * Các mục còn lại là đề xuất (docs/art/proposals/T-157-tran-1v1/README.md), chờ người dùng xác nhận.
 */
export interface DuelRules {
  /** true: pet vừa vào không ra lệnh trong lượt đó, địch vẫn đánh. false: đổi xong được ra lệnh tiếp. */
  swapCostsTurn: boolean;
  /** Pet gục thì pet thay vào không mất lượt (địch không đánh thêm). false: địch đánh ngay pet vừa thay. */
  freeReplacement: boolean;
  /** Phòng thủ giảm bao nhiêu phần trăm sát thương. */
  guardPct: number;
  /** Gai bám sân: phần trăm HP tối đa pet mất khi vào sân, và số lượt gai còn lại sau khi đặt. */
  spikeEntryPct: number;
  spikeTurns: number;
  /** Đòn diện rộng: phần trăm sức đòn chạm mỗi pet trên ghế. Không hạ gục pet trên ghế (còn ít nhất 1 HP). */
  benchSplashPct: Readonly<Record<IntentArea, number>>;
  /** Đòn diện rộng chạm tối đa bao nhiêu pet trên ghế. */
  benchSplashCount: Readonly<Record<IntentArea, number>>;
  elementPct: number;
  breakExposedPct: number;
  breakExposedTurns: number;
  phaseHpPct: number;
  /** HP địch trong dữ liệu đặt cho ba pet cùng đánh; 1v1 dùng bao nhiêu phần trăm của số đó, theo loại địch (T-159). */
  foeHpPct: Readonly<Record<EnemyVariant, number>>;
}

export const DUEL_RULES: DuelRules = {
  swapCostsTurn: true,
  freeReplacement: true,
  guardPct: 50,
  spikeEntryPct: 10,
  spikeTurns: 2,
  benchSplashPct: { don: 0, 'hai-o': 20, 'ca-hang': 20 },
  benchSplashCount: { don: 0, 'hai-o': 1, 'ca-hang': 2 },
  elementPct: 150,
  breakExposedPct: 150,
  breakExposedTurns: 2,
  phaseHpPct: 50,
  foeHpPct: { thuong: 100, 'nhiem-gai': 100, boss: 50 },
};
