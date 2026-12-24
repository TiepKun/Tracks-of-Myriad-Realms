import type { Collider } from '../../core/world/region';

// T-153. Thứ tự vẽ theo chiều sâu (Y-sort) cho cảnh 2.5D: vật có chân nằm xa hơn (z nhỏ, phía bắc) vẽ trước,
// vật gần (z lớn) vẽ sau và che lên.
// - Giữa các vật đứng yên: khóa tĩnh `sortZ` (hộp lấy mép nam, vật tròn lấy tâm).
// - Giữa nhân vật và vật cản: luật theo cặp `actorInFront`, vì nhân vật đứng ngang một khối dài không ở sau khối
//   dù chân nằm bắc mép nam của khối. `depthOrder` ghép hai luật bằng sắp topo trên các cặp chồng nhau trên màn.

export interface Sortable {
  /** z (mét) của điểm chân. */
  sortZ: number;
  /** Bằng khóa thì so tiếp số này (nhỏ vẽ trước); bằng nữa thì giữ thứ tự đưa vào. */
  tie?: number;
}

/** Khóa sâu tĩnh của vật cản (so giữa các vật đứng yên): hộp lấy mép nam, tròn lấy tâm. So với nhân vật dùng `actorInFront`. */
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

type Box = Extract<Collider, { kind: 'box' }>;
const EDGE = 1e-9;
/** Cột sát mép trong của hộp (mét) để lấy mép bắc khi nhân vật đứng cạnh. */
const NEAR = 1e-6;

/** Bốn đỉnh của hộp trên mặt XZ. Quy ước xoay như core/world/move.ts: thế giới = tâm + (lx·cos − lz·sin, lx·sin + lz·cos). */
function boxCorners(c: Box): Array<{ x: number; z: number }> {
  const rot = c.rot ?? 0;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const hw = c.w / 2;
  const hd = c.d / 2;
  return ([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]] as const).map(([lx, lz]) => ({ x: c.x + lx * cos - lz * sin, z: c.z + lx * sin + lz * cos }));
}

/** Dải x của hộp. */
export function boxXSpan(c: Box): { min: number; max: number } {
  const xs = boxCorners(c).map((p) => p.x);
  return { min: Math.min(...xs), max: Math.max(...xs) };
}

/**
 * Khoảng z (mét) mà hộp chiếm trên cột dọc x: `zn` mép bắc, `zs` mép nam ở cột đó. null khi cột không cắt hộp
 * (x ở ngoài hoặc đúng mép dải x của hộp).
 */
export function boxColumn(c: Box, x: number): { zn: number; zs: number } | null {
  const pts = boxCorners(c);
  const span = boxXSpan(c);
  if (!(x > span.min + EDGE && x < span.max - EDGE)) return null;
  let zn = Infinity;
  let zs = -Infinity;
  for (let i = 0; i < 4; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % 4]!;
    if (Math.abs(q.x - p.x) < EDGE) continue;
    const t = (x - p.x) / (q.x - p.x);
    if (t < 0 || t > 1) continue;
    const z = p.z + t * (q.z - p.z);
    zn = Math.min(zn, z);
    zs = Math.max(zs, z);
  }
  return zn <= zs ? { zn, zs } : null;
}

/**
 * Nhân vật có chân ở `p` (mét) vẽ sau, tức che lên, vật cản `c`?
 * - Vật tròn: theo tâm (chân nam hơn tâm thì ở trước). Bằng nhau thì nhân vật ở trước.
 * - Hộp, cột dọc qua tâm nhân vật cắt hộp: ở trước khi chân nam hơn mép nam của hộp ở cột đó, ở sau khi bắc hơn mép bắc.
 * - Hộp, tâm nhân vật ngoài dải x (đứng cạnh khối, kể cả trong khe giữa khối và vách): so với mép bắc của khối ở cột
 *   sát nhân vật nhất. Chân nam hơn mép bắc thì nhân vật đứng ngang khối: ở trước, phần hình rộng hơn thân (mũ, ba lô)
 *   không bị khối cắt. Bắc hơn mép bắc thì ở sau. Hộp không xoay thì cả hai trường hợp đều là so với mép bắc z − d/2.
 */
export function actorInFront(p: { x: number; z: number }, c: Collider): boolean {
  if (c.kind === 'circle') return p.z >= c.z;
  const inside = boxColumn(c, p.x);
  if (inside) {
    if (p.z >= inside.zs) return true;
    if (p.z <= inside.zn) return false;
    // Chân lọt vào trong hộp (va chạm không cho xảy ra): lấy giữa hộp.
    return p.z >= (inside.zn + inside.zs) / 2;
  }
  const span = boxXSpan(c);
  const near = p.x <= span.min ? span.min + NEAR : span.max - NEAR;
  const edge = boxColumn(c, near);
  return edge ? p.z > edge.zn : true;
}

/** Khung hình trên màn (texel của cảnh), nửa mở: [x0, x1) × [y0, y1). */
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const rectsOverlap = (a: Rect, b: Rect): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/**
 * Hình dạng dùng để so sâu: nhân vật (điểm chân), vật cản của vùng, gờ đá (mặt gờ, nhân vật đứng lên được), hay tấm
 * chỉ có khóa `sortZ` (gai cửa, Đài Lửa, Lõi Gai, bậc gờ, kén rễ: nhân vật nam hơn khóa thì ở trước).
 */
export type DepthShape =
  | { kind: 'actor'; x: number; z: number }
  | { kind: 'collider'; collider: Collider }
  | { kind: 'ledge'; box: { x: number; z: number; w: number; d: number } }
  | { kind: 'flat' };

/**
 * Nhân vật ở `p` vẽ sau (che lên) khối gờ đá `box`? Đứng trên mặt gờ (chân trong mặt gờ, chỉ có được khi đã dựng bậc)
 * thì luôn ở trước khối. Ngoài mặt gờ thì như một hộp vật cản (`actorInFront`).
 */
export function actorInFrontOfLedge(p: { x: number; z: number }, box: { x: number; z: number; w: number; d: number }): boolean {
  if (Math.abs(p.x - box.x) <= box.w / 2 && Math.abs(p.z - box.z) <= box.d / 2) return true;
  return actorInFront(p, { kind: 'box', ...box });
}

export interface DepthItem extends Sortable {
  rect: Rect;
  shape: DepthShape;
}

/** Âm: `a` vẽ trước `b`. Dương: `b` vẽ trước `a`. 0: không ràng buộc (giữ thứ tự ySort). */
export function depthCompare(a: DepthItem, b: DepthItem): number {
  const sa = a.shape;
  const sb = b.shape;
  const byKey = a.sortZ - b.sortZ || (a.tie ?? 0) - (b.tie ?? 0);
  if (sa.kind === 'actor' && sb.kind === 'actor') return byKey;
  if (sa.kind === 'actor') {
    if (sb.kind === 'collider') return actorInFront(sa, sb.collider) ? 1 : -1;
    if (sb.kind === 'ledge') return actorInFrontOfLedge(sa, sb.box) ? 1 : -1;
    return a.sortZ >= b.sortZ ? 1 : -1;
  }
  if (sb.kind === 'actor') return -depthCompare(b, a);
  return byKey;
}

/**
 * Thứ tự vẽ: chỉ các cặp có khung chồng nhau trên màn mới ràng buộc nhau (cặp không chồng thì thứ tự không đổi hình).
 * Sắp topo ổn định theo ySort: trong các thứ đã sẵn sàng, lấy thứ đứng đầu theo ySort. Gặp vòng (hiếm, chỉ khi luật
 * theo cặp mâu thuẫn trên ba thứ chồng nhau) thì phá vòng bằng thứ còn lại đứng đầu theo ySort. Trả mảng mới.
 */
export function depthOrder<T extends DepthItem>(items: readonly T[], cmp: (a: T, b: T) => number = depthCompare): T[] {
  const base = ySort(items);
  const n = base.length;
  const next: number[][] = base.map(() => []);
  const indeg = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (!rectsOverlap(base[i]!.rect, base[j]!.rect)) continue;
      if (cmp(base[i]!, base[j]!) > 0) {
        next[j]!.push(i);
        indeg[i]!++;
      } else {
        next[i]!.push(j);
        indeg[j]!++;
      }
    }
  }
  const done = new Array<boolean>(n).fill(false);
  const out: T[] = [];
  for (let k = 0; k < n; k++) {
    let pick = -1;
    for (let i = 0; i < n && pick < 0; i++) if (!done[i] && indeg[i] === 0) pick = i;
    if (pick < 0) pick = done.indexOf(false);
    done[pick] = true;
    out.push(base[pick]!);
    for (const j of next[pick]!) indeg[j]!--;
  }
  return out;
}
