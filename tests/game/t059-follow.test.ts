import { describe, expect, it } from 'vitest';
import { FollowTrail, FOLLOW_GAP, FOLLOWER_RADIUS, TRAIL_MAX, TRAIL_SPACING } from '../../src/game/follow';
import { HERO_RADIUS, stepHero } from '../../src/core/world/move';
import type { Vec2 } from '../../src/core/world/move';
import type { RegionDef } from '../../src/core/world/region';

const region = (colliders: RegionDef['colliders']): RegionDef =>
  ({ id: 't', name: 't', size: { w: 60, d: 60 }, colliders, interactables: [], links: [], props: [], spawns: {} }) as unknown as RegionDef;

const walk = (t: FollowTrail, r: RegionDef, from: Vec2, dir: Vec2, seconds: number, flags: string[] = []): Vec2 => {
  let h = from;
  for (let i = 0; i < seconds * 60; i++) {
    h = stepHero(h, dir, 5, 1000 / 60, r, HERO_RADIUS, flags);
    t.update(h, 1000 / 60, r, flags);
  }
  return h;
};
const d = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

describe('T-059 FollowTrail', () => {
  it('vệt cách nhau >= 0,4 m và giới hạn 64 điểm', () => {
    const r = region([]);
    const t = new FollowTrail({ x: 2, z: 30 });
    walk(t, r, { x: 2, z: 30 }, { x: 1, z: 0 }, 8);
    for (let i = 1; i < t.trail.length; i++) expect(d(t.trail[i]!, t.trail[i - 1]!)).toBeGreaterThanOrEqual(TRAIL_SPACING - 1e-9);
    expect(t.trail.length).toBeLessThanOrEqual(TRAIL_MAX);
    expect(t.trail.length).toBeGreaterThan(40);
  });

  it('pet bám sau hero khoảng ~1,6 m khi đi thẳng và đứng yên khi dừng', () => {
    const r = region([]);
    const t = new FollowTrail({ x: 2, z: 30 });
    const h = walk(t, r, { x: 2, z: 30 }, { x: 1, z: 0 }, 5);
    expect(d(t.position, h)).toBeGreaterThan(1.2);
    expect(d(t.position, h)).toBeLessThan(2.2);
    expect(t.position.x).toBeLessThan(h.x);
    // hero đứng yên: pet tới đích ~1,6 m
    for (let i = 0; i < 120; i++) t.update(h, 1000 / 60, r, []);
    expect(d(t.position, h)).toBeCloseTo(FOLLOW_GAP, 1);
  });

  it('pet không xuyên collider', () => {
    // hero đi vòng qua tường dày; pet theo vệt nhưng không bao giờ nằm trong hộp
    const wall = { kind: 'box', x: 20, z: 30, w: 1, d: 10 } as const;
    const r = region([wall]);
    const t = new FollowTrail({ x: 10, z: 30 });
    let h: Vec2 = { x: 10, z: 30 };
    const path: Vec2[] = [{ x: 1, z: 0 }, { x: 0, z: 1 }, { x: 1, z: 0 }];
    for (const [i, dir] of path.entries()) {
      const secs = [1.6, 1.8, 1.2][i]!;
      for (let k = 0; k < secs * 60; k++) {
        h = stepHero(h, dir, 5, 1000 / 60, r, HERO_RADIUS, []);
        t.update(h, 1000 / 60, r, []);
        const p = t.position;
        const inside = Math.abs(p.x - 20) < 0.5 + FOLLOWER_RADIUS - 1e-3 && Math.abs(p.z - 30) < 5 + FOLLOWER_RADIUS - 1e-3;
        expect(inside).toBe(false);
      }
    }
  });

  it('bắt kịp (dịch chuyển) khi xa hơn 8 m', () => {
    const r = region([]);
    const t = new FollowTrail({ x: 2, z: 30 });
    t.update({ x: 2.5, z: 30 }, 16, r, []);
    t.update({ x: 30, z: 30 }, 16, r, []); // hero nhảy xa (ví dụ gọi setPos)
    expect(d(t.position, { x: 30, z: 30 })).toBeLessThan(FOLLOW_GAP + 0.5);
  });

  it('bắt kịp khi kẹt > 1,5 s', () => {
    // pet đứng trong khe kín giữa hai tường, đích nằm bên kia tường
    const r = region([{ kind: 'box', x: 10, z: 30, w: 1, d: 20 }]);
    const t = new FollowTrail({ x: 8.5, z: 30 });
    const hero: Vec2[] = [];
    for (let i = 0; i <= 10; i++) hero.push({ x: 8.5 + i * 0.5, z: 30 }); // vệt xuyên qua tường (hero "dịch chuyển")
    let teleported = false;
    for (const h of hero) {
      for (let k = 0; k < 20; k++) {
        t.update(h, 1000 / 60, r, []);
        if (t.position.x > 10.9) teleported = true;
      }
    }
    for (let k = 0; k < 120; k++) t.update(hero[hero.length - 1]!, 1000 / 60, r, []);
    expect(teleported || t.position.x > 10.9).toBe(true);
  });

  it('tất định: cùng dãy vào cho cùng kết quả', () => {
    const run = (): Vec2 => {
      const r = region([{ kind: 'circle', x: 15, z: 30, r: 1 }]);
      const t = new FollowTrail({ x: 5, z: 30 });
      walk(t, r, { x: 5, z: 30 }, { x: 1, z: 0.1 }, 4);
      return t.position;
    };
    expect(run()).toEqual(run());
  });
});
