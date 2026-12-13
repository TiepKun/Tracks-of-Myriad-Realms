import type { Slot } from '../core/combat/types';
import type { PetUid } from '../core/ids';

// T-130 G1. Phần của trạng thái trận mà sân 3D cần (chỉ đọc): pet từng ô, địch, ô đang chọn lệnh, ô bị ý định địch nhắm.
// Ở tầng game để render và ui (ngang hàng) cùng dùng mà không import nhau. UI dựng ra (`stageView`), render đọc.
export interface StageSlotView { uid: PetUid; speciesId: string; down: boolean }
export interface StageView {
  slots: [StageSlotView | null, StageSlotView | null, StageSlotView | null];
  enemy: { speciesId: string; down: boolean };
  activeSlot: Slot | null;
  targetSlot: Slot | null;
}
