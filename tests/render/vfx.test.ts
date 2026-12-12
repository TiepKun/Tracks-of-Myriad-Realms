import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Texture } from 'three';
import type { Mesh, MeshBasicMaterial } from 'three';
import { AssetCache } from '../../src/render/AssetCache';
import { VfxLayer } from '../../src/render/Vfx';
import { setStill } from '../../src/render/still';
import { VFX, attackVfxId, totalMs, vfxFrame } from '../../src/render/vfx-defs';
import type { VfxDef } from '../../src/render/vfx-defs';

// T-112. Dữ liệu khung khớp a-khung.json của T-107 A, đổi khung theo thời gian, phát/gỡ không rò cache.
interface Spec { id: string; frames: number; msPerFrame: number; loop: boolean; anchor: { x: number; y: number }; frameTexels: [number, number] }
const read = (p: string): Spec[] => JSON.parse(readFileSync(p, 'utf8')) as Spec[];
// T-124: thêm Vỏ Xoắn và Dựng Bậc của Ốc theo b-khung.json của T-120 B.
const spec = [...read('docs/art/proposals/T-107-vfx-pixel/a-khung.json'), ...read('docs/art/proposals/T-120-vfx-oc/b-khung.json')];

describe('vfx-defs', () => {
  it('mỗi dải trong game khớp a-khung.json (T-107) hoặc b-khung.json (T-120) (số khung, ms, anchor, cỡ ô 30)', () => {
    for (const d of Object.values(VFX)) {
      const s = spec.find((x) => x.id === d.id)!;
      expect(s, d.id).toBeDefined();
      expect({ f: d.frames, ms: d.msPerFrame, loop: d.loop, a: d.anchor }).toEqual({ f: s.frames, ms: s.msPerFrame, loop: s.loop, a: { x: s.anchor.x, y: s.anchor.y } });
      expect(s.frameTexels).toEqual([30, 30]);
    }
  });
  it('vfxFrame: theo thời gian, hết thì null, lặp thì quay vòng, trễ (âm) thì null', () => {
    const d = VFX['che-mua']!;
    expect(vfxFrame(d, 0)).toBe(0);
    expect(vfxFrame(d, 99)).toBe(0);
    expect(vfxFrame(d, 100)).toBe(1);
    expect(vfxFrame(d, totalMs(d) - 1)).toBe(7);
    expect(vfxFrame(d, totalMs(d))).toBeNull();
    expect(vfxFrame(d, -1)).toBeNull();
    const loop = { ...d, loop: true };
    expect(vfxFrame(loop, totalMs(d) + 100)).toBe(1);
  });
  it('attackVfxId theo loài, loài chưa có dải thì null', () => {
    expect(attackVfxId('nam-o', 'danh-thuong')).toBe('danh-thuong-nam-o');
    expect(attackVfxId('cu-la-ban', 'ky-nang')).toBe('ky-nang-cu');
    expect(attackVfxId('oc-bac-thang', 'ky-nang')).toBe('vo-xoan'); // T-124
    expect(attackVfxId('oc-bac-thang', 'danh-thuong')).toBeNull(); // chưa có dải Đánh thường của Ốc
    for (const sp of ['nam-o', 'bo-den', 'cu-la-ban']) for (const v of ['danh-thuong', 'ky-nang'] as const) expect(VFX[attackVfxId(sp, v)!]).toBeDefined();
  });
});

describe('VfxLayer', () => {
  const cam = new PerspectiveCamera();
  cam.updateMatrixWorld(true);
  const make = (): { cache: AssetCache; layer: VfxLayer } => {
    const cache = new AssetCache();
    return { cache, layer: new VfxLayer(cache, () => new Texture()) };
  };
  it('phát, chạy theo thời gian thực (không theo số khung hình), hết thì gỡ và trả cache', () => {
    const { cache, layer } = make();
    expect(layer.play('che-mua', { x: 3, z: 4 })).toBe(true);
    expect(layer.play('khong-co', { x: 0, z: 0 })).toBe(false);
    expect(layer.active()).toBe(1);
    // 800 ms chạy bằng 4 bước 200 ms hay 80 bước 10 ms đều kết thúc cùng lúc.
    for (let i = 0; i < 3; i++) layer.update(0.2, cam, 0.057);
    expect(layer.active()).toBe(1);
    layer.update(0.2, cam, 0.057);
    expect(layer.active()).toBe(0);
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
    expect(layer.history()).toEqual(['che-mua']);
  });
  it('trễ: chưa hiện, tới giờ mới chạy', () => {
    const { layer } = make();
    layer.play('danh-thuong-nam-o', { x: 0, z: 0 }, 0.5);
    layer.update(0.4, cam, 0.057);
    expect(layer.group.children[0]!.visible).toBe(false);
    layer.update(0.2, cam, 0.057);
    expect(layer.group.children[0]!.visible).toBe(true);
  });
  it('dải lặp là hoạt ảnh nền: đứng yên khi cờ still bật, chạy khi tắt; dải một lần luôn chạy', () => {
    const table = VFX as Record<string, VfxDef>;
    table['tmp-loop'] = { ...VFX['che-mua']!, id: 'tmp-loop', loop: true };
    try {
      const { layer } = make();
      layer.play('tmp-loop', { x: 0, z: 0 });
      const mesh = layer.group.children[0] as Mesh;
      const map = (mesh.material as MeshBasicMaterial).map!;
      setStill(true);
      for (let i = 0; i < 5; i++) layer.update(0.1, cam, 0.057);
      expect(map.offset.x).toBe(0);
      setStill(false);
      layer.update(0.25, cam, 0.057);
      expect(map.offset.x).toBeGreaterThan(0);
      layer.dispose();
      const once = make().layer;
      once.play('che-mua', { x: 0, z: 0 });
      setStill(true);
      for (let i = 0; i < 5; i++) once.update(0.2, cam, 0.057);
      expect(once.active()).toBe(0);
    } finally {
      setStill(false);
      delete table['tmp-loop'];
    }
  });
  it('preload giữ tham chiếu và dispose trả sạch', () => {
    const { cache, layer } = make();
    layer.preload();
    expect(cache.stats().entries).toBe(Object.keys(VFX).length);
    layer.play('thuan-hoa', { x: 0, z: 0 });
    layer.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });
});
