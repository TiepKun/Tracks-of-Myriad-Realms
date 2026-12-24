import type { Collider, RegionDef } from './region';

// T-014. Di chuyển nhân vật hình tròn trên mặt phẳng XZ, trượt dọc vách.
// `inputToDir` trả hướng theo màn hình (lên = -z, xuống = +z, trái = -x, phải = +x); lớp render/game xoay sang hướng
// thế giới theo yaw camera trước khi gọi `stepHero` (T-109). `stepHero` làm việc hoàn toàn trên tọa độ thế giới. Hàm thuần, không đọc đồng hồ.
// Quy ước box.rot giống validate.ts: tọa độ cục bộ lx = dx*cos + dz*sin, lz = -dx*sin + dz*cos.

export interface MoveInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}
export interface Vec2 {
  x: number;
  z: number;
}

export const HERO_RADIUS = 0.35;
/** Tốc độ đi của Nhà Chinh Phục (m/s). Dùng chung cho cảnh 3D (main.ts) và phòng pixel 2D (game/room-walk.ts). */
export const HERO_WALK_SPEED = 5;
/** Tốc độ chạy khi giữ Shift (m/s; T-152, GDD-NARRATIVE). Bước chạy 7×0,36 = 2,52 m ≈ bước đi 5×0,48 = 2,4 m nên chân không trượt. */
export const HERO_RUN_SPEED = 7;
export const MAX_STEP_MS = 100;
const MAX_ITER = 4;
const EPS = 1e-6;

export function inputToDir(input: MoveInput): Vec2 {
  const x = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const z = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (x === 0 && z === 0) return { x: 0, z: 0 };
  const len = Math.hypot(x, z);
  return { x: x / len, z: z / len };
}

// Đẩy tâm (x,z) ra khỏi collider nếu bán kính radius chồng lên. Trả null nếu không chồng.
function pushOut(c: Collider, x: number, z: number, radius: number): Vec2 | null {
  if (c.kind === 'circle') {
    const dx = x - c.x;
    const dz = z - c.z;
    const min = c.r + radius;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) return null;
    const d = Math.sqrt(d2);
    if (d < EPS) return { x: c.x + min, z: c.z };
    return { x: c.x + (dx / d) * min, z: c.z + (dz / d) * min };
  }
  const rot = c.rot ?? 0;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const dx = x - c.x;
  const dz = z - c.z;
  const lx = dx * cos + dz * sin;
  const lz = -dx * sin + dz * cos;
  const hw = c.w / 2;
  const hd = c.d / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cz = Math.max(-hd, Math.min(hd, lz));
  const ox = lx - cx;
  const oz = lz - cz;
  const d2 = ox * ox + oz * oz;
  let nx: number;
  let nz: number;
  if (d2 > EPS * EPS) {
    if (d2 >= radius * radius) return null;
    const d = Math.sqrt(d2);
    nx = cx + (ox / d) * radius;
    nz = cz + (oz / d) * radius;
  } else {
    // tâm nằm trong (hoặc sát mép) hộp: đẩy ra mặt gần nhất
    const px = hw - Math.abs(lx);
    const pz = hd - Math.abs(lz);
    if (px <= pz) {
      nx = (lx >= 0 ? hw : -hw) + (lx >= 0 ? radius : -radius);
      nz = lz;
    } else {
      nx = lx;
      nz = (lz >= 0 ? hd : -hd) + (lz >= 0 ? radius : -radius);
    }
  }
  // về tọa độ thế giới: nghịch đảo của phép quay trên
  return { x: c.x + nx * cos - nz * sin, z: c.z + nx * sin + nz * cos };
}

function resolve(p: Vec2, region: RegionDef, radius: number, flags: readonly string[]): Vec2 {
  let x = p.x;
  let z = p.z;
  for (let i = 0; i < MAX_ITER; i++) {
    let moved = false;
    for (const c of region.colliders) {
      if (c.openWhenFlag !== undefined && flags.includes(c.openWhenFlag)) continue;
      const r = pushOut(c, x, z, radius);
      if (r) {
        x = r.x;
        z = r.z;
        moved = true;
      }
    }
    x = Math.max(radius, Math.min(region.size.w - radius, x));
    z = Math.max(radius, Math.min(region.size.d - radius, z));
    if (!moved) break;
  }
  return { x, z };
}

export function stepHero(
  pos: Vec2,
  dir: Vec2,
  speed: number,
  dtMs: number,
  region: RegionDef,
  radius: number = HERO_RADIUS,
  flags: readonly string[] = [],
): Vec2 {
  const dt = Math.max(0, Math.min(MAX_STEP_MS, dtMs)) / 1000;
  const dist = speed * dt;
  if (!(dist > 0) || (dir.x === 0 && dir.z === 0)) return { x: pos.x, z: pos.z };
  const n = Math.max(1, Math.ceil(dist / (radius * 0.5)));
  const sx = (dir.x * dist) / n;
  const sz = (dir.z * dist) / n;
  let p = { x: pos.x, z: pos.z };
  for (let i = 0; i < n; i++) p = resolve({ x: p.x + sx, z: p.z + sz }, region, radius, flags);
  return p;
}
