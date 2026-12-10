import { MAX_STEP_MS, stepHero } from '../core/world/move';
import type { Vec2 } from '../core/world/move';
import type { RegionDef } from '../core/world/region';

// T-059. Pet đi theo bám dấu đường. Logic thuần, tất định theo dt, không import engine.
// Hero để lại điểm đã đi qua; pet nhắm điểm cách hero FOLLOW_GAP mét dọc vệt, đi qua stepHero
// cùng collider/cờ của vùng. Xa quá hoặc kẹt quá lâu thì dịch chuyển tới điểm trên vệt.

export const TRAIL_SPACING = 0.4;
export const TRAIL_MAX = 64;
export const FOLLOW_GAP = 1.6;
export const FOLLOWER_RADIUS = 0.3;
export const FOLLOW_BASE_SPEED = 5;
export const FOLLOW_MAX_SPEED = 9;
export const CATCHUP_DIST = 8;
export const STUCK_SECONDS = 1.5;
const ARRIVE = 0.06;

export class FollowTrail {
  private points: Vec2[] = [];
  private pet: Vec2 = { x: 0, z: 0 };
  private heading = 0;
  private stuck = 0;

  constructor(start: Vec2) {
    this.reset(start);
  }

  /** Đặt lại khi đổi vùng: vệt chỉ còn điểm spawn, pet đứng ở đó. */
  reset(at: Vec2): void {
    this.points = [{ x: at.x, z: at.z }];
    this.pet = { x: at.x, z: at.z };
    this.stuck = 0;
  }

  get position(): Vec2 {
    return { x: this.pet.x, z: this.pet.z };
  }
  /** rotation.y của mô hình (mũi ở +z). */
  get facing(): number {
    return this.heading;
  }
  get trail(): readonly Vec2[] {
    return this.points;
  }

  /** Điểm cách hero `gap` mét dọc vệt (đoạn cuối: điểm cũ nhất). */
  targetPoint(hero: Vec2, gap = FOLLOW_GAP): Vec2 {
    let remaining = gap;
    let cur = hero;
    for (let i = this.points.length - 1; i >= 0; i--) {
      const p = this.points[i]!;
      const seg = Math.hypot(p.x - cur.x, p.z - cur.z);
      if (seg >= remaining && seg > 0) {
        const t = remaining / seg;
        return { x: cur.x + (p.x - cur.x) * t, z: cur.z + (p.z - cur.z) * t };
      }
      remaining -= seg;
      cur = p;
    }
    return { x: cur.x, z: cur.z };
  }

  update(hero: Vec2, dtMs: number, region: RegionDef, flags: readonly string[]): void {
    // ghi vệt
    const last = this.points[this.points.length - 1]!;
    if (Math.hypot(hero.x - last.x, hero.z - last.z) >= TRAIL_SPACING) {
      this.points.push({ x: hero.x, z: hero.z });
      if (this.points.length > TRAIL_MAX) this.points.shift();
    }
    let left = Math.max(0, dtMs);
    while (left > 0) {
      const step = Math.min(MAX_STEP_MS, left);
      left -= step;
      this.move(hero, step, region, flags);
    }
  }

  private move(hero: Vec2, dtMs: number, region: RegionDef, flags: readonly string[]): void {
    const dt = dtMs / 1000;
    const toHero = Math.hypot(hero.x - this.pet.x, hero.z - this.pet.z);
    if (toHero > CATCHUP_DIST || this.stuck > STUCK_SECONDS) {
      this.pet = this.targetPoint(hero);
      this.stuck = 0;
      return;
    }
    const target = this.targetPoint(hero);
    const dx = target.x - this.pet.x;
    const dz = target.z - this.pet.z;
    const dist = Math.hypot(dx, dz);
    if (dist < ARRIVE) {
      this.stuck = 0;
      this.faceHero(hero);
      return;
    }
    const speed = Math.min(
      FOLLOW_MAX_SPEED,
      Math.max(0.5, (FOLLOW_BASE_SPEED * toHero) / FOLLOW_GAP),
      dist / dt,
    );
    const dir = { x: dx / dist, z: dz / dist };
    const next = stepHero(this.pet, dir, speed, dtMs, region, FOLLOWER_RADIUS, flags);
    const moved = Math.hypot(next.x - this.pet.x, next.z - this.pet.z);
    const want = speed * dt;
    // kẹt: đi được dưới 30% quãng đường muốn đi mà đích còn xa
    if (dist > 0.5 && moved < want * 0.3) this.stuck += dt;
    else this.stuck = 0;
    if (moved > 1e-4) this.heading = Math.atan2(next.x - this.pet.x, next.z - this.pet.z);
    this.pet = next;
  }

  private faceHero(hero: Vec2): void {
    const dx = hero.x - this.pet.x;
    const dz = hero.z - this.pet.z;
    if (Math.hypot(dx, dz) > 0.3) this.heading = Math.atan2(dx, dz);
  }
}
