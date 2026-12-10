import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../src/core/data/regions';
import { HERO_RADIUS, inputToDir, stepHero } from '../../src/core/world/move';
import type { Collider, RegionDef } from '../../src/core/world/region';

const R = HERO_RADIUS;
const mk = (colliders: Collider[], w = 20, d = 20): RegionDef => ({
  id: 't', continentId: 'c', worldId: 'w', name: 't', size: { w, d },
  spawns: {}, colliders, interactables: [], links: [], props: [],
});
const none = { up: false, down: false, left: false, right: false };

function inside(c: Collider, x: number, z: number, margin: number): boolean {
  if (c.kind === 'circle') return Math.hypot(x - c.x, z - c.z) < c.r + margin - 1e-4;
  const rot = c.rot ?? 0;
  const dx = x - c.x, dz = z - c.z;
  const lx = dx * Math.cos(rot) + dz * Math.sin(rot);
  const lz = -dx * Math.sin(rot) + dz * Math.cos(rot);
  // hộp mở rộng margin (xấp xỉ bảo thủ: dùng hình chữ nhật mở rộng trừ góc bo)
  const ex = Math.max(Math.abs(lx) - c.w / 2, 0), ez = Math.max(Math.abs(lz) - c.d / 2, 0);
  return Math.hypot(ex, ez) < margin - 1e-4;
}

describe('inputToDir', () => {
  it('chuẩn hóa và đúng hướng màn hình', () => {
    expect(inputToDir(none)).toEqual({ x: 0, z: 0 });
    expect(inputToDir({ ...none, up: true })).toEqual({ x: 0, z: -1 });
    expect(inputToDir({ ...none, right: true })).toEqual({ x: 1, z: 0 });
    const d = inputToDir({ ...none, up: true, right: true });
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(1, 9);
    expect(inputToDir({ ...none, left: true, right: true })).toEqual({ x: 0, z: 0 });
  });
});

describe('stepHero', () => {
  it('đi tự do đúng quãng đường', () => {
    const p = stepHero({ x: 5, z: 5 }, { x: 1, z: 0 }, 4, 100, mk([]));
    expect(p.x).toBeCloseTo(5.4, 6);
    expect(p.z).toBeCloseTo(5, 6);
  });
  it('đi chéo vào tường thẳng thì trượt dọc tường', () => {
    const wall = mk([{ kind: 'box', x: 10, z: 5, w: 1, d: 10 }]); // tường x 9.5..10.5
    let p = { x: 9.5 - R - 0.05, z: 5 };
    const dir = inputToDir({ ...none, right: true, down: true });
    for (let i = 0; i < 30; i++) p = stepHero(p, dir, 4, 16, wall);
    expect(p.x).toBeLessThanOrEqual(9.5 - R + 1e-6);
    expect(p.x).toBeGreaterThan(9.5 - R - 0.01);
    expect(p.z).toBeGreaterThan(5 + 30 * 0.016 * 4 * Math.SQRT1_2 * 0.95);
  });
  it('vào góc trong của hai box thì dừng ở góc', () => {
    const corner = mk([
      { kind: 'box', x: 10, z: 5, w: 1, d: 10 }, // x 9.5..10.5, z 0..10
      { kind: 'box', x: 5, z: 10, w: 10, d: 1 }, // z 9.5..10.5
    ]);
    let p = { x: 5, z: 5 };
    const dir = inputToDir({ ...none, right: true, down: true });
    for (let i = 0; i < 200; i++) p = stepHero(p, dir, 4, 16, corner);
    expect(p.x).toBeCloseTo(9.5 - R, 2);
    expect(p.z).toBeCloseTo(9.5 - R, 2);
  });
  it('box xoay 45 độ chặn và trượt', () => {
    const c: Collider = { kind: 'box', x: 10, z: 10, w: 4, d: 1, rot: Math.PI / 4 };
    const reg = mk([c]);
    let p = { x: 6, z: 10 };
    let maxX = -Infinity;
    for (let i = 0; i < 300; i++) {
      p = stepHero(p, { x: 1, z: 0 }, 4, 16, reg);
      expect(inside(c, p.x, p.z, R)).toBe(false);
      if (i < 60) maxX = Math.max(maxX, p.x);
    }
    expect(maxX).toBeLessThan(10); // bị chặn thay vì xuyên thẳng qua
    expect(Math.abs(p.z - 10)).toBeGreaterThan(1); // trượt dọc cạnh chéo rồi vòng qua đầu hộp
  });
  it('circle (rễ cây) chặn và trượt quanh', () => {
    const c: Collider = { kind: 'circle', x: 10, z: 10, r: 1 };
    const reg = mk([c]);
    let p = { x: 7, z: 10.1 };
    for (let i = 0; i < 400; i++) {
      p = stepHero(p, { x: 1, z: 0 }, 4, 16, reg);
      expect(Math.hypot(p.x - 10, p.z - 10)).toBeGreaterThanOrEqual(1 + R - 1e-6);
    }
    expect(p.x).toBeGreaterThan(11); // đã vòng qua
  });
  it('dt lớn bị kẹp, không xuyên tường dày 0,2 m', () => {
    const reg = mk([{ kind: 'box', x: 10, z: 5, w: 0.2, d: 10 }]);
    let p = { x: 9.5 - R, z: 5 };
    for (let i = 0; i < 20; i++) p = stepHero(p, { x: 1, z: 0 }, 20, 1000, reg);
    expect(p.x).toBeLessThanOrEqual(10 - 0.1 - R + 1e-6);
    // một bước 1000 ms chỉ đi tối đa 100 ms
    const q = stepHero({ x: 2, z: 2 }, { x: 1, z: 0 }, 4, 1000, mk([]));
    expect(q.x).toBeCloseTo(2.4, 6);
  });
  it('không ra khỏi biên vùng', () => {
    const reg = mk([], 10, 8);
    let p = { x: 5, z: 4 };
    for (const d of [{ x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }, { x: 0, z: -1 }]) {
      for (let i = 0; i < 200; i++) p = stepHero(p, d, 6, 50, reg);
      expect(p.x).toBeGreaterThanOrEqual(R - 1e-9);
      expect(p.x).toBeLessThanOrEqual(10 - R + 1e-9);
      expect(p.z).toBeGreaterThanOrEqual(R - 1e-9);
      expect(p.z).toBeLessThanOrEqual(8 - R + 1e-9);
    }
  });
  it('tất định', () => {
    const reg = REGIONS['loi-re']!;
    const run = () => {
      const s0 = reg.spawns['tu-tram']!;
      let p = { x: s0.x, z: s0.z };
      for (let i = 0; i < 100; i++) p = stepHero(p, inputToDir({ ...none, right: i % 3 === 0, down: true }), 4, 16, reg);
      return p;
    };
    expect(run()).toEqual(run());
  });
});

describe('dữ liệu thật', () => {
  it('đi chuỗi hướng cố định không bao giờ nằm trong collider', () => {
    for (const reg of [REGIONS['loi-re']!, REGIONS['tram-giao-gioi']!]) {
      const spawn = Object.values(reg.spawns)[0]!;
      const dirs = [
        { ...none, right: true }, { ...none, down: true, right: true }, { ...none, down: true },
        { ...none, left: true, down: true }, { ...none, left: true }, { ...none, up: true, left: true },
        { ...none, up: true }, { ...none, up: true, right: true },
      ].map(inputToDir);
      let p = { x: spawn.x, z: spawn.z };
      for (let k = 0; k < 400; k++) {
        const dir = dirs[Math.floor(k / 25) % dirs.length]!;
        p = stepHero(p, dir, 4.5, 16, reg);
        for (const c of reg.colliders) expect(inside(c, p.x, p.z, R)).toBe(false);
      }
    }
  });

  // BFS trên lưới 0,5 m, nút hợp lệ khi tròn bán kính R không chạm collider/biên.
  function reachable(reg: RegionDef, from: { x: number; z: number }) {
    const s = 0.5;
    const nx = Math.floor(reg.size.w / s), nz = Math.floor(reg.size.d / s);
    const free = (i: number, j: number) => {
      const x = i * s, z = j * s;
      if (x < R || z < R || x > reg.size.w - R || z > reg.size.d - R) return false;
      return !reg.colliders.some((c) => inside(c, x, z, R));
    };
    // điểm xuất phát/đích có thể lệch lưới: gắn vào nút tự do gần nhất trong bán kính 0,5
    const near = (p: { x: number; z: number }) => {
      const out: Array<[number, number]> = [];
      const ci = Math.round(p.x / s), cj = Math.round(p.z / s);
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          const i = ci + di, j = cj + dj;
          if (i < 0 || j < 0 || i > nx || j > nz || !free(i, j)) continue;
          if (Math.hypot(i * s - p.x, j * s - p.z) <= 0.75) out.push([i, j]);
        }
      return out;
    };
    const seen = new Set<string>();
    const queue: Array<[number, number]> = near(from);
    queue.forEach(([i, j]) => seen.add(`${i},${j}`));
    while (queue.length) {
      const [i, j] = queue.shift()!;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a > nx || b > nz || seen.has(`${a},${b}`) || !free(a, b)) continue;
        seen.add(`${a},${b}`);
        queue.push([a, b]);
      }
    }
    return (p: { x: number; z: number }) => near(p).some(([i, j]) => seen.has(`${i},${j}`));
  }

  it.each([
    ['loi-re', 'tu-tram', ['rain-trail-01', 'rain-trail-02', 'gap-nam-o', 'cong-tram']],
    ['tram-giao-gioi', 'bat-dau', ['diep', 'ban-cham-pet', 'dai-do-vet', 'cong-loi-re']],
  ])('liên thông %s từ %s', (rid, spawnId, targets) => {
    const reg = REGIONS[rid]!;
    const sp = reg.spawns[spawnId]!;
    const reach = reachable(reg, sp);
    for (const t of targets) {
      const it = reg.interactables.find((i) => i.id === t)!;
      expect(it, t).toBeDefined();
      expect(reach(it), `${rid}: ${t} không tới được`).toBe(true);
    }
  });
});
