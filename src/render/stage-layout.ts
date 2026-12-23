import { cameraBasis } from './CameraRig';
import type { Vec2Like } from './CameraRig';

// T-114. Bố cục sân trận theo màn hình (thuần, test được): ba ô của ta nằm ngang ở phía gần camera, địch ở phía xa,
// nhân vật đứng sau đội. Mọi khoảng cách tính bằng mét trên mặt đất, trục theo yaw camera.
export const SLOT_SPACING = 1.9;
export const OURS_BACK = 1.7;
export const ENEMY_FORWARD = 2.0;
export const HERO_BACK = 2.3;
export const HERO_SIDE = -3.7;
/** Dời tâm nhìn về phía camera để sân nằm giữa dải trống giữa thanh địch và dải thẻ. */
export const FOCUS_BACK = 0.4;
export const STAGE_MARGIN = 5;
/** T-138. Boss Mẹ Rễ Ngược to hơn pet 2–3 lần, lùi ra sau để không đè hàng ta. */
export const BOSS_SCALE = 2.0;
export const BOSS_BACK = 0.3;

/**
 * T-156 (thử, chỉ bật bằng `?e2e=1&goc=`). Góc nhìn trận: A chéo 3/4, B ngang, C ngang + cận cảnh khi ra đòn.
 * `axis` là hướng từ phe ta sang phe địch, `row` là bước từ ô Trái sang ô Phải; [phải màn, xa camera], mét trên mặt đất.
 */
export type StageAngle = 'A' | 'B' | 'C';
export interface StageShot {
  pitchDeg: number;
  dist: number;
  /** Khoảng cách zoom khi đang diễn đòn (null: giữ nguyên). */
  closeDist: number | null;
  axis: [number, number];
  row: [number, number];
  /** Nửa khoảng cách giữa hai hàng. */
  half: number;
  hero: [number, number];
  /** Dời điểm nhìn: [phải, xa camera]. Âm ở số thứ hai là nhìn thấp xuống, sân nhích lên màn. */
  focus: [number, number];
  /** Quay mặt pet về phía camera bao nhiêu (0 = nhìn nghiêng hẳn). */
  toCamera: number;
  beatSec: number;
  vfxScale: number;
  /** Tỉ lệ vòng chọn ô và dấu bị nhắm. */
  markScale: number;
}
const SIDE: Omit<StageShot, 'closeDist' | 'beatSec'> = { pitchDeg: 20, dist: 9.6, axis: [1, 0], row: [0.95, -1.6], half: 2.35, hero: [-4.2, 0.5], focus: [0, -0.75], toCamera: 0.45, vfxScale: 2, markScale: 0.62 };
export const STAGE_SHOTS: Readonly<Record<StageAngle, StageShot>> = {
  A: { pitchDeg: 30, dist: 11.4, closeDist: null, axis: [0.9, 0.44], row: [1.15, -1.1], half: 2.45, hero: [-4.3, -1.4], focus: [0, -0.1], toCamera: 0.25, beatSec: 0.6, vfxScale: 2, markScale: 0.62 },
  B: { ...SIDE, closeDist: null, beatSec: 0.6 },
  C: { ...SIDE, closeDist: 7.6, beatSec: 0.9 },
};

export interface StageLayout {
  center: Vec2Like;
  slots: [Vec2Like, Vec2Like, Vec2Like];
  /** Ô địch giữa (T-138: ba ô địch đối xứng với ba ô ta). */
  enemy: Vec2Like;
  enemies: [Vec2Like, Vec2Like, Vec2Like];
  hero: Vec2Like;
  /** Điểm camera nhìn vào trong trận. */
  focus: Vec2Like;
  /** rotation.y của pet ta (nhìn về địch), của địch (nhìn về phía ta) và của nhân vật. */
  oursFacing: number;
  enemyFacing: number;
}

const at = (c: Vec2Like, a: Vec2Like, ka: number, b: Vec2Like, kb: number): Vec2Like => ({ x: c.x + a.x * ka + b.x * kb, z: c.z + a.z * ka + b.z * kb });

/** Giữ tâm sân cách mép vùng tối thiểu để pet và nhân vật không ra ngoài đất. */
export function clampCenter(p: Vec2Like, size: { w: number; d: number }): Vec2Like {
  const m = STAGE_MARGIN;
  return { x: Math.min(Math.max(p.x, m), Math.max(m, size.w - m)), z: Math.min(Math.max(p.z, m), Math.max(m, size.d - m)) };
}

/** T-156. Sân nhìn nghiêng: ta bên trái, địch bên phải, ô Trái ở xa và ô Phải ở gần camera (tên ô vẫn đúng từ trái qua phải). */
export function sideStageLayout(center: Vec2Like, yaw: number, s: StageShot): StageLayout {
  const { right, forward } = cameraBasis(yaw);
  const p = (r: number, f: number): Vec2Like => at(center, right, r, forward, f);
  const rows = (sign: number): StageLayout['slots'] =>
    [-1, 0, 1].map((i) => p(sign * s.half * s.axis[0] + i * s.row[0], sign * s.half * s.axis[1] + i * s.row[1])) as StageLayout['slots'];
  const face = (sign: number): number => {
    const r = sign * s.axis[0];
    const f = sign * s.axis[1] - s.toCamera;
    return Math.atan2(right.x * r + forward.x * f, right.z * r + forward.z * f);
  };
  const enemies = rows(1);
  return { center, slots: rows(-1), enemy: enemies[1], enemies, hero: p(...s.hero), focus: p(...s.focus), oursFacing: face(1), enemyFacing: face(-1) };
}

export function stageLayout(center: Vec2Like, yaw: number): StageLayout {
  const { right, forward, back } = cameraBasis(yaw);
  const facingOf = (d: Vec2Like): number => Math.atan2(d.x, d.z);
  return {
    center,
    slots: [-1, 0, 1].map((i) => at(center, right, i * SLOT_SPACING, back, OURS_BACK)) as StageLayout['slots'],
    enemy: at(center, forward, ENEMY_FORWARD, right, 0),
    enemies: [-1, 0, 1].map((i) => at(center, forward, ENEMY_FORWARD, right, i * SLOT_SPACING)) as StageLayout['enemies'],
    hero: at(center, right, HERO_SIDE, back, HERO_BACK),
    focus: at(center, back, FOCUS_BACK, right, 0),
    oursFacing: facingOf(forward),
    enemyFacing: facingOf(back),
  };
}
