import { DUNGEONS } from '../core/data/dungeons';
import { ENCOUNTERS } from '../core/data/encounters';
import { dungeonRegionView, progressOf, roomOf } from '../core/state/dungeon';
import type { PersistentState } from '../core/state/types';
import type { RegionDef } from '../core/world/region';

// T-153. Trạng thái phòng mà cảnh pixel 2D cần để chọn hình (chỉ đọc, suy từ trạng thái bền của core): cổng đi tiếp còn
// bị gai chặn, điểm gặp đã thắng, Đài Lửa Tinh đã thắp, cờ (bậc gờ đá đã dựng, Nhạn đã được cứu). Cùng nguồn với cảnh 3D
// (`syncDungeon` của main.ts đọc `dungeonRegionView` và `litBraziers`).

export interface RoomState {
  /** Cổng (id vật `gate`) đi tiếp còn khóa vì phòng chưa xong. */
  lockedGates: readonly string[];
  /** Điểm gặp (id vật `encounter`) đã thắng. */
  clearedEncounters: readonly string[];
  /** Đài Lửa Tinh (id vật `brazier`) đã thắp. */
  litBraziers: readonly string[];
  flags: readonly string[];
}

/** Trạng thái phòng của vùng `region` theo trạng thái bền `p`. Vùng không phải phòng hang thì chỉ có cờ. */
export function roomStateOf(region: RegionDef, p: Pick<PersistentState, 'dungeons' | 'flags'>): RoomState {
  const view = dungeonRegionView(region, p, { dungeons: DUNGEONS, encounters: ENCOUNTERS });
  const ref = roomOf(region.id, DUNGEONS);
  const lit = ref !== undefined && progressOf(p, ref.dungeon.id).litBraziers.includes(ref.room.id);
  return {
    lockedGates: view.lockedGates,
    clearedEncounters: view.clearedEncounters,
    litBraziers: lit ? region.interactables.filter((i) => i.kind === 'brazier').map((i) => i.id) : [],
    flags: [...p.flags],
  };
}
