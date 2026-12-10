import type { RegionId } from '../core/ids';

/** Điểm xuất hiện mặc định khi nạp bản lưu: vị trí từng khung không được lưu. */
export const DEFAULT_SPAWN: Record<RegionId, string> = {
  'tram-giao-gioi': 'bat-dau',
  'loi-re': 'tu-tram',
};

export function defaultSpawn(regionId: RegionId): string {
  return DEFAULT_SPAWN[regionId] ?? DEFAULT_SPAWN['tram-giao-gioi'] ?? 'bat-dau';
}
