import type { GameState } from '../core/state/types';
import { defaultSpawn } from './spawns';

export type RecoveryPlan =
  | { kind: 'none' }
  | { kind: 'load-region'; regionId: string; spawnId: string }
  | { kind: 'hero-select' };

/**
 * Phòng thủ khi một thao tác bị bỏ (ví dụ "Bỏ thay đổi" sau lỗi ghi) mà màn hình không còn gì để chơi:
 * không có vùng nào được nạp. Không bao giờ để màn trống chặn input.
 */
export function planRecovery(state: GameState, ui: { regionLoaded: boolean; heroSelectOpen: boolean }): RecoveryPlan {
  if (ui.regionLoaded) return { kind: 'none' };
  const p = state.persistent;
  if (p.hero) return { kind: 'load-region', regionId: p.regionId, spawnId: defaultSpawn(p.regionId, p) };
  return ui.heroSelectOpen ? { kind: 'none' } : { kind: 'hero-select' };
}
