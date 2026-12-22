import { GAME_DATA } from '../core/data/game-data';
import { SPAWN_DAI, SPAWN_VAO } from '../core/data/dungeons';
import type { RegionId } from '../core/ids';
import { progressOf, roomOf } from '../core/state/dungeon';
import type { PersistentState } from '../core/state/types';

/** Điểm xuất hiện mặc định khi nạp bản lưu: vị trí từng khung không được lưu. */
export const DEFAULT_SPAWN: Record<RegionId, string> = {
  'tram-giao-gioi': 'bat-dau',
  'loi-re': 'tu-tram',
};

/**
 * Điểm xuất hiện khi nạp bản lưu. Phòng hang (T-137): cạnh Đài Lửa Tinh nếu Đài của phòng này đang kích hoạt (bản lưu
 * ghi ở Đài), còn lại cửa vào phòng.
 */
export function defaultSpawn(regionId: RegionId, p?: Pick<PersistentState, 'dungeons'>): string {
  const room = roomOf(regionId, GAME_DATA.dungeons);
  if (room) {
    const here = p !== undefined && room.room.brazier && progressOf(p, room.dungeon.id).activeBrazier === room.room.id;
    return here ? SPAWN_DAI : SPAWN_VAO;
  }
  return DEFAULT_SPAWN[regionId] ?? DEFAULT_SPAWN['tram-giao-gioi'] ?? 'bat-dau';
}
