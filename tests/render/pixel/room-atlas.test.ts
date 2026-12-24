import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HRG_CUA_RE } from '../../../src/core/data/regions/hang-re-gai';
import { HERO_RADIUS } from '../../../src/core/world/move';
import type { Collider } from '../../../src/core/world/region';
import { ROOM_PROJ } from '../../../src/render/pixel/project';
import { parseRoomManifest } from '../../../src/render/pixel/room-atlas';
import { colliderSortZ } from '../../../src/render/pixel/ysort';

// T-153. Atlas phòng mẫu Cửa Rễ (scripts/pixel/xuat-phong-mau.py) khớp dữ liệu vùng thật: mỗi vật cản của vùng có
// đúng một hình vẽ cho nó, hình không bịa vật cản, cổng có gai là cổng thật, cùng phép chiếu với renderer.

const DIR = join(__dirname, '../../../src/assets/pixel/cua-re');
const raw: unknown = JSON.parse(readFileSync(join(DIR, 'manifest.json'), 'utf8'));
const m = parseRoomManifest(raw);

/** Cỡ ảnh PNG đọc từ khối IHDR (byte 16–23). */
function pngSize(file: string): { w: number; h: number } {
  const b = readFileSync(join(DIR, file));
  expect(b.subarray(1, 4).toString('latin1')).toBe('PNG');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

const sameCollider = (a: Collider, b: Collider): boolean =>
  a.kind === b.kind && a.x === b.x && a.z === b.z &&
  (a.kind === 'circle' ? b.kind === 'circle' && a.r === b.r : b.kind === 'box' && a.w === b.w && a.d === b.d && (a.rot ?? 0) === (b.rot ?? 0));

describe('atlas Cửa Rễ', () => {
  it('là phòng hrg-1-cua-re và dùng đúng phép chiếu của renderer', () => {
    expect(m.id).toBe(HRG_CUA_RE.id);
    expect(m.proj).toEqual(ROOM_PROJ);
  });
  it('mỗi vật cản của vùng có đúng một hình, khóa Y-sort theo vật cản', () => {
    for (const c of HRG_CUA_RE.colliders) {
      const art = m.props.filter((p) => sameCollider(p.collider, c));
      expect(art, JSON.stringify(c)).toHaveLength(1);
      expect(art[0]!.sortZ).toBeCloseTo(colliderSortZ(c), 9);
    }
  });
  it('không có hình vẽ vật cản không có trong dữ liệu vùng', () => {
    for (const p of m.props) expect(HRG_CUA_RE.colliders.some((c) => sameCollider(p.collider, c)), p.id).toBe(true);
  });
  it('gai chặn cửa vẽ cho cổng đi tiếp thật của phòng', () => {
    expect(m.gates.length).toBeGreaterThan(0);
    for (const g of m.gates) {
      expect(HRG_CUA_RE.links.some((l) => l.gateId === g.gateId)).toBe(true);
      const i = HRG_CUA_RE.interactables.find((x) => x.id === g.gateId);
      expect(i?.kind).toBe('gate');
      expect(Math.abs(i!.x - g.x)).toBeLessThan(0.5);
      // Gai nằm trong ô cửa ở vách bắc: người áp sát cửa (chân ở z ≥ bán kính) luôn vẽ sau, không bị gai che (review T-153).
      expect(g.sortZ).toBeLessThan(HERO_RADIUS);
    }
  });
  it('bảng tên là tên vùng', () => {
    expect(m.hud.name.text).toBe(HRG_CUA_RE.name);
  });
  it('lớp nền và lớp trước đúng cỡ ảnh đã vẽ; mỗi tấm chia đều khung, điểm chân nằm trong khung', () => {
    expect(pngSize(m.layers.nen)).toEqual({ w: m.proj.w, h: m.proj.h });
    expect(pngSize(m.layers.truoc)).toEqual({ w: m.proj.w, h: m.proj.h });
    for (const [name, s] of Object.entries(m.sheets)) {
      const size = pngSize(s.file);
      expect(size.w, name).toBe(s.w * s.cols);
      expect(size.h % s.h, name).toBe(0);
      expect(s.ax >= 0 && s.ax < s.w && s.ay >= 0 && s.ay < s.h, name).toBe(true);
      const frames = (size.w / s.w) * (size.h / s.h);
      for (const [c, clip] of Object.entries(s.clips)) for (const f of clip.frames) expect(f, `${name}.${c}`).toBeLessThan(frames);
    }
  });
  it('người và pet có đủ dáng hai hướng; nhịp T-150 C (đi 480 ms, chạy 360 ms, pet nảy 600 ms)', () => {
    const total = (name: string, clip: string): number => {
      const c = m.sheets[name]!.clips[clip]!;
      return typeof c.ms === 'number' ? c.ms * c.frames.length : c.ms.reduce((a, b) => a + b, 0);
    };
    for (const side of ['phai', 'trai']) {
      expect(total('nguoi', `di-${side}`)).toBe(480);
      expect(total('nguoi', `chay-${side}`)).toBe(360);
      expect(total('cu-la-ban', `di-${side}`)).toBe(600);
      expect(m.sheets['nguoi']!.clips[`dung-${side}`]).toBeDefined();
      expect(m.sheets['cu-la-ban']!.clips[`dung-${side}`]).toBeDefined();
    }
  });
  it('ghi nguồn từng tệp (nét Codex nguyên hay ghép tạm)', () => {
    for (const s of Object.values(m.sheets)) expect(m.sources[s.file.replace(/\.png$/, '')]).toMatch(/^(codex|ghep-tam)$/);
    expect(m.sources['nen']).toBeDefined();
  });
});

describe('parseRoomManifest (test âm)', () => {
  const clone = (): Record<string, unknown> => JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
  it('báo lỗi kèm tên trường', () => {
    expect(() => parseRoomManifest(null)).toThrow(/manifest/);
    const a = clone();
    (a.proj as Record<string, unknown>).ppmX = 'x';
    expect(() => parseRoomManifest(a)).toThrow(/proj\.ppmX/);
    const b = clone();
    ((b.props as Record<string, unknown>[])[0]!).sheet = 'khong-co';
    expect(() => parseRoomManifest(b)).toThrow(/props\[0\]\.sheet/);
    const c = clone();
    const nguoi = (c.sheets as Record<string, Record<string, Record<string, Record<string, unknown>>>>)['nguoi']!;
    nguoi.clips!['di-phai']!.ms = [1];
    expect(() => parseRoomManifest(c)).toThrow(/clips\.di-phai\.ms/);
    const d = clone();
    (d.sources as Record<string, unknown>)['nen'] = 'tu-ve';
    expect(() => parseRoomManifest(d)).toThrow(/sources\.nen/);
    const e = clone();
    delete ((e.gates as Record<string, unknown>[])[0]!).sortZ;
    expect(() => parseRoomManifest(e)).toThrow(/gates\[0\]\.sortZ/);
  });
});
