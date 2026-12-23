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
