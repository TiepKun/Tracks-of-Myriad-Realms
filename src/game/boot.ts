import type { LoadResult } from '../core/save/load';
import type { GameState } from '../core/state/types';
import { defaultSpawn } from './spawns';

/** Màn hình đầu tiên sau khi nạp. Hàm thuần: main.ts chỉ việc dựng theo kết quả này. */
export type BootPlan =
  | { screen: 'hero-select'; initial?: GameState; toast?: string }
  | { screen: 'play'; state: GameState; regionId: string; spawnId: string; toast?: string }
  | { screen: 'load-error'; reason: string; canStartNew: boolean };

export function planBoot(result: LoadResult): BootPlan {
  switch (result.kind) {
    case 'moi':
      return { screen: 'hero-select' };
    case 'loi':
      return { screen: 'load-error', reason: result.reason, canStartNew: result.canStartNew };
    case 'da-nap': {
      const n = result.repaired.length;
      const toast = n > 0 ? `Đã sửa ${n} lỗi nhỏ trong bản lưu` : undefined;
      const p = result.state.persistent;
      if (!p.hero) return { screen: 'hero-select', initial: result.state, ...(toast ? { toast } : {}) };
      return {
        screen: 'play',
        state: result.state,
        regionId: p.regionId,
        spawnId: defaultSpawn(p.regionId, p),
        ...(toast ? { toast } : {}),
      };
    }
  }
}
