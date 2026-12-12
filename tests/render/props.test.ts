import { Color, InstancedMesh, Mesh } from 'three';
import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../src/core/data/regions';
import { AssetCache } from '../../src/render/AssetCache';
import { OcclusionFader } from '../../src/render/OcclusionFader';
import { P } from '../../src/render/palette';
import { buildGround } from '../../src/render/props/ground';
import * as M from '../../src/render/props/models';
import { rainPixels, RAIN_H, RAIN_W } from '../../src/render/props/rain';
import { insideCollider, scatter } from '../../src/render/props/scatter';
import { RegionScene } from '../../src/render/RegionScene';

// T-110: môi trường pixel. Mọi màu đỉnh phải nằm trong bảng A; mô hình ghép một geometry; cảnh dựng và dispose sạch.

const PALETTE = new Set<number>(Object.values(P));
const hexOf = (r: number, g: number, b: number): number => new Color().setRGB(r, g, b).getHex();

function colorsOf(g: BufferGeometry): Set<number> {
  const a = g.getAttribute('color');
  const out = new Set<number>();
  for (let i = 0; i < a.count; i++) out.add(hexOf(a.getX(i), a.getY(i), a.getZ(i)));
  return out;
}

const MODELS: Record<string, () => BufferGeometry> = {
  tree: M.tree,
  mushroomBig: M.mushroomBig,
  mushroomSmall: M.mushroomSmall,
  rockBig: M.rockBig,
  rockSmall: M.rockSmall,
  tuft: () => M.tuft(false),
  tuftFlower: () => M.tuft(true),
  fence: M.fenceSegment,
  lantern: M.lantern,
  gate: () => M.gateStone(false),
  gateRung: () => M.gateStone(true),
  shrineBase: M.shrineBase,
  shrineDisc: M.shrineDisc,
  observatory: M.observatory,
  slab: M.slab,
  house: M.stationHouse,
  crate: M.crate,
  bench: M.careBench,
  diep: M.diep,
  cliff: () => M.rootCliff(24, 2, 2.2),
  cliffThinX: () => M.rootCliff(6, 54.5, 2.2),
  mound: () => M.rootMound(1.8),
  pillars: () => M.rainPillars(13.5),
};

describe('mô hình low-poly (T-110)', () => {
  for (const [name, make] of Object.entries(MODELS)) {
    it(`${name}: một geometry, đủ thuộc tính, màu thuộc bảng A`, () => {
      const g = make();
      expect(g.index).toBeNull();
      const n = g.getAttribute('position').count;
      expect(n).toBeGreaterThan(0);
      expect(n % 3).toBe(0);
      expect(g.getAttribute('normal').count).toBe(n);
      expect(g.getAttribute('color').count).toBe(n);
      for (const hex of colorsOf(g)) expect(PALETTE.has(hex), `#${hex.toString(16)}`).toBe(true);
      for (let i = 0; i < n * 3; i++) expect(Number.isFinite(g.getAttribute('position').array[i])).toBe(true);
    });
  }
});

describe('mặt đất', () => {
  for (const def of Object.values(REGIONS)) {
    it(`${def.id}: lưới 20x20 ô, hai tông xen kẽ, màu thuộc bảng A`, () => {
      const g = buildGround(def);
      expect(g.getAttribute('position').count).toBeGreaterThanOrEqual(20 * 20 * 6);
      const cols = colorsOf(g);
      for (const hex of cols) expect(PALETTE.has(hex)).toBe(true);
      expect(cols.size).toBeGreaterThanOrEqual(4);
    });
  }
});

describe('rải đồ trang trí', () => {
  const loiRe = REGIONS['loi-re']!;
  it('cùng vùng cùng muối thì cùng kết quả', () => {
    expect(scatter(loiRe, 'tuft', 40)).toEqual(scatter(loiRe, 'tuft', 40));
    expect(scatter(loiRe, 'tuft', 40)).not.toEqual(scatter(loiRe, 'khac', 40));
  });
  it('tránh collider, vật tương tác và nằm trong vùng', () => {
    for (const def of Object.values(REGIONS)) {
      for (const s of scatter(def, 'x', 120, { margin: 0.5 })) {
        expect(insideCollider(def, s.x, s.z, 0.4)).toBe(false);
        expect(s.x).toBeGreaterThan(0);
        expect(s.x).toBeLessThan(def.size.w);
        expect(s.z).toBeLessThan(def.size.d);
        for (const i of def.interactables) expect(Math.hypot(s.x - i.x, s.z - i.z)).toBeGreaterThan(i.radius);
      }
    }
  });
});

describe('mưa', () => {
  it('texture 16x32 RGBA, màu thuộc bảng (giọt, giấy)', () => {
    for (const layer of [0, 1] as const) {
      const d = rainPixels(layer);
      expect(d.length).toBe(RAIN_W * RAIN_H * 4);
      for (let i = 0; i < d.length; i += 4) {
        const hex = (d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!;
        expect([P.giay, P.giot]).toContain(hex);
      }
    }
  });
});

describe('RegionScene', () => {
  for (const def of Object.values(REGIONS)) {
    it(`${def.id}: dựng, đủ marker, vật che có cờ, dispose trả hết`, () => {
      const cache = new AssetCache();
      const scene = new RegionScene(def, cache);
      const meshes: Mesh[] = [];
      scene.group.traverse((o) => {
        if ((o as Mesh).isMesh) meshes.push(o as Mesh);
      });
      const ids = meshes.map((m) => m.userData.interactableId).filter(Boolean);
      expect(ids.sort()).toEqual(def.interactables.map((i) => i.id).sort());
      expect(meshes.some((m) => m.userData.occluder === true)).toBe(true);
      expect(meshes.filter((m) => (m as unknown as InstancedMesh).isInstancedMesh).length).toBeGreaterThan(0);
      // Mọi vật liệu của vật che phải mờ được (OcclusionFader nhân bản vật liệu).
      for (const m of meshes.filter((x) => x.userData.occluder)) expect(Array.isArray(m.material)).toBe(false);
      new OcclusionFader().reset();
      scene.update(0.016);
      scene.setFlags(['mo-luong-mua']);
      scene.dispose();
      expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
    });
  }

  it('Lối Rễ: vách mưa chỉ vài mesh (không còn hàng chục mesh lẻ), ẩn khi có cờ mở', () => {
    const def = REGIONS['loi-re']!;
    const scene = new RegionScene(def, new AssetCache());
    const walls = scene.group.children.filter((c) => c.type === 'Group' && c.children.length > 0 && c.position.x === 21.5);
    expect(walls.length).toBe(1);
    expect(walls[0]!.children.length).toBeLessThanOrEqual(6);
    expect(walls[0]!.visible).toBe(true);
    scene.setFlags(['mo-luong-mua']);
    expect(walls[0]!.visible).toBe(false);
    scene.setFlags([]);
    expect(walls[0]!.visible).toBe(true);
    scene.dispose();
  });
});
