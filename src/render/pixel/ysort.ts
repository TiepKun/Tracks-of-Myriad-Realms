import type { Collider } from '../../core/world/region';

// T-153. Thứ tự vẽ theo chiều sâu (Y-sort) cho cảnh 2.5D: vật có chân nằm xa hơn (z nhỏ, phía bắc) vẽ trước,
// vật gần (z lớn) vẽ sau và che lên. Khóa là z (mét) của điểm chân; khối hộp dùng mép nam, vật tròn dùng tâm.

export interface Sortable {
  /** z (mét) của điểm chân. */
  sortZ: number;
  /** Bằng khóa thì so tiếp số này (nhỏ vẽ trước); bằng nữa thì giữ thứ tự đưa vào. */
  tie?: number;
}

/** Khóa sâu của vật cản: hộp (không xoay) lấy mép nam, tròn lấy tâm. Nhân vật đứng sát mép bắc sẽ bị khối che. */
export function colliderSortZ(c: Collider): number {
  if (c.kind === 'circle') return c.z;
  if ((c.rot ?? 0) === 0) return c.z + c.d / 2;
  // Hộp xoay: mép nam là đỉnh có z lớn nhất.
  const cos = Math.abs(Math.cos(c.rot!));
  const sin = Math.abs(Math.sin(c.rot!));
  return c.z + (c.w / 2) * sin + (c.d / 2) * cos;
}

/** Sắp xếp ổn định theo `sortZ` rồi `tie`. Trả mảng mới. */
export function ySort<T extends Sortable>(items: readonly T[]): T[] {
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => a.item.sortZ - b.item.sortZ || (a.item.tie ?? 0) - (b.item.tie ?? 0) || a.i - b.i)
    .map((e) => e.item);
}
