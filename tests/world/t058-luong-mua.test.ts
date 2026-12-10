import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../src/core/data/regions';
import { HERO_RADIUS, stepHero } from '../../src/core/world/move';
import type { Vec2 } from '../../src/core/world/move';
import { validateRegions } from '../../src/core/world/validate';
import type { RegionDef } from '../../src/core/world/region';

const loi = REGIONS['loi-re']!;
const OPEN = ['mo-luong-mua'];

/** Đi theo dir tới khi hết `ms` mili giây (bước 50 ms). */
function walk(from: Vec2, dir: Vec2, ms: number, flags: readonly string[], region: RegionDef = loi): Vec2 {
  let p = from;
  for (let t = 0; t < ms; t += 50) p = stepHero(p, dir, 5, 50, region, HERO_RADIUS, flags);
  return p;
}

describe('T-058 vách luồng mưa ngược', () => {
  it('dữ liệu hợp lệ; vách có cờ, rìa là field-obstacle che-mua', () => {
    expect(validateRegions(REGIONS)).toEqual([]);
    expect(loi.colliders.some((c) => c.openWhenFlag === 'mo-luong-mua')).toBe(true);
    expect(loi.interactables.find((i) => i.id === 'ria-luong-mua')).toMatchObject({ kind: 'field-obstacle', abilityId: 'che-mua' });
  });
  it('validate bắt cờ lạ và thiếu abilityId', () => {
    const r = structuredClone(REGIONS);
    r['loi-re']!.colliders.push({ kind: 'circle', x: 30, z: 50, r: 1, openWhenFlag: 'co-la' });
    r['loi-re']!.interactables.find((i) => i.id === 'ria-luong-mua')!.abilityId = '';
    const e = validateRegions(r).join('\n');
    expect(e).toContain('co-la');
    expect(e).toContain('abilityId');
  });
  it('thiếu cờ: bị chặn ở phía nam vách, kể cả đi nhanh', () => {
    const p = walk({ x: 22, z: 9 }, { x: 0, z: -1 }, 3000, []);
    expect(p.z).toBeGreaterThan(5.5);
  });
  it('có cờ: đi qua tới phía bắc, rồi quay lại phía nam (hai chiều)', () => {
    const north = walk({ x: 22, z: 9 }, { x: 0, z: -1 }, 3000, OPEN);
    expect(north.z).toBeLessThan(3);
    const back = walk(north, { x: 0, z: 1 }, 3000, OPEN);
    expect(back.z).toBeGreaterThan(9);
    // mất cờ (ví dụ giả định): đứng phía nam vẫn bị chặn
    expect(walk(back, { x: 0, z: -1 }, 3000, []).z).toBeGreaterThan(5.5);
  });
  it('không đi vòng được qua vách tây, vách đông khi thiếu cờ', () => {
    const e = walk({ x: 30, z: 9 }, { x: 1, z: -1 }, 4000, []);
    expect(e.z).toBeGreaterThan(5.5);
    const w = walk({ x: 10, z: 9 }, { x: -1, z: -1 }, 4000, []);
    expect(w.z).toBeGreaterThan(5.5);
  });
  it('tuyến M1/M2 vẫn liên thông khi thiếu cờ: spawn -> dấu 1 -> dấu 2 -> điểm gặp', () => {
    const path: Vec2[] = [
      { x: 20, z: 52 }, { x: 18, z: 47 }, { x: 10, z: 47 }, { x: 10, z: 38 }, { x: 29, z: 38 }, { x: 29, z: 24 },
      { x: 30, z: 21 }, { x: 29, z: 25 }, { x: 19, z: 25 }, { x: 19, z: 12 }, { x: 18, z: 9 },
    ];
    let p = path[0]!;
    for (const t of path.slice(1)) {
      for (let i = 0; i < 400 && Math.hypot(t.x - p.x, t.z - p.z) > 0.4; i++) {
        const d = Math.hypot(t.x - p.x, t.z - p.z);
        p = stepHero(p, { x: (t.x - p.x) / d, z: (t.z - p.z) / d }, 5, 50, loi, HERO_RADIUS, []);
      }
      expect(Math.hypot(t.x - p.x, t.z - p.z), `tới (${t.x}, ${t.z})`).toBeLessThanOrEqual(0.4);
    }
  });
  it('khoảng trống sau vách có điểm xuất hiện hợp lệ', () => {
    expect(loi.spawns['sau-luong-mua']).toBeDefined();
  });
});
