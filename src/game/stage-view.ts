import type { Slot } from '../core/combat/types';
import type { EnemyVariant } from '../core/data/types';
import type { PetUid } from '../core/ids';

// T-130 G1. Phần của trạng thái trận mà sân 3D cần (chỉ đọc): pet từng ô, địch, ô đang chọn lệnh, ô bị ý định địch nhắm.
// Ở tầng game để render và ui (ngang hàng) cùng dùng mà không import nhau. UI dựng ra (`stageView`), render đọc.
export interface StageSlotView { uid: PetUid; speciesId: string; down: boolean }
/** T-138. Một địch trên sân: ô giữ nguyên cả khi gục (địch gục nằm lại ô). `armor`: số mảnh Giáp Gai còn lại, null nếu không có giáp. */
export interface StageEnemyView { speciesId: string; variant: EnemyVariant; down: boolean; armor: number | null }
export type StageEnemies = [StageEnemyView | null, StageEnemyView | null, StageEnemyView | null];
export interface StageView {
  slots: [StageSlotView | null, StageSlotView | null, StageSlotView | null];
  /** T-138. Ba ô địch trái, giữa, phải (null = ô trống). Trận một địch: ô giữa. */
  enemies: StageEnemies;
  activeSlot: Slot | null;
  /** Ô ta ưu tiên của ý định địch (để dấu nhắm cũ chạy); `targetSlots` là hợp mọi ô bị nhắm (diện rộng tô nhiều ô). */
  targetSlot: Slot | null;
  targetSlots: Slot[];
  /** Ô địch đang được chọn làm mục tiêu (vòng sáng), null khi không ở bước chọn. */
  pickSlot: Slot | null;
  /** Số vòng Ô Gai còn lại trên từng ô ta (0 = không gai). */
  spikes: [number, number, number];
}
