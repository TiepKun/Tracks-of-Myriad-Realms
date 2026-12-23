import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Texture } from 'three';
import type { Mesh, MeshBasicMaterial } from 'three';
import { AssetCache } from '../../src/render/AssetCache';
import { VfxLayer } from '../../src/render/Vfx';
import { setStill } from '../../src/render/still';
import { AREA_VFX, HANG_EVENT_VFX, INTENT_VFX, VFX, attackVfxId, enemyHitVfxId, totalMs, vfxFrame } from '../../src/render/vfx-defs';
import type { VfxDef } from '../../src/render/vfx-defs';

// T-112. Dữ liệu khung khớp a-khung.json của T-107 A, đổi khung theo thời gian, phát/gỡ không rò cache.
interface Spec { id: string; frames: number; msPerFrame: number; loop: boolean; anchor: { x: number; y: number }; frameTexels: [number, number] }
const read = (p: string): Spec[] => JSON.parse(readFileSync(p, 'utf8')) as Spec[];
// T-124: thêm Vỏ Xoắn và Dựng Bậc của Ốc theo b-khung.json của T-120 B.
const spec = [...read('docs/art/proposals/T-107-vfx-pixel/a-khung.json'), ...read('docs/art/proposals/T-120-vfx-oc/b-khung.json')];

// T-138: dải hang theo scripts/vfx/hang-strips.json (khung.json của dải, anchor có thể ghi đè).
interface HangEntry { id: string; khung: string; khungId: string; anchor?: { x: number; y: number }; lift: number }
const hang = JSON.parse(readFileSync('scripts/vfx/hang-strips.json', 'utf8')) as HangEntry[];
const BASE_IDS = Object.keys(VFX).filter((id) => !VFX[id]!.group);

describe('vfx-defs', () => {
  it('mỗi dải hang khớp khung.json mà hang-strips.json trỏ tới (số khung, ms, loop), anchor = ghi đè hoặc khung, ô 30', () => {
    expect(Object.values(VFX).filter((d) => d.group === 'hang').map((d) => d.id).sort()).toEqual(hang.map((m) => m.id).sort());
    for (const m of hang) {
      const s = read(m.khung).find((x) => x.id === m.khungId)!;
      const d = VFX[m.id]!;
      expect({ f: d.frames, ms: d.msPerFrame, loop: d.loop, a: d.anchor, lift: d.lift, g: d.group }).toEqual({ f: s.frames, ms: s.msPerFrame, loop: s.loop, a: m.anchor ?? s.anchor, lift: m.lift, g: 'hang' });
      expect(s.frameTexels).toEqual([30, 30]);
    }
    expect(VFX['mat-giap']!.anchor).toEqual({ x: 15, y: 15 }); // neo giáp (15,15), không theo (15,22) của c-khung.json
    expect(VFX['dai-lua-kich']).toBeUndefined(); // thuộc T-153
  });
  it('bảng sự kiện/diện rộng/ý định trỏ tới dải có thật; enemyHitVfxId ưu tiên ý định rồi diện rộng', () => {
    for (const id of [...Object.values(HANG_EVENT_VFX), ...Object.values(AREA_VFX), ...Object.values(INTENT_VFX)]) expect(VFX[id], id).toBeDefined();
    expect(enemyHitVfxId('dap-re', 'don')).toBe('boss-dap-re');
    expect(enemyHitVfxId('bao-tu-gai', 'hai-o')).toBe('dien-rong');
    expect(enemyHitVfxId('quet-re', 'ca-hang')).toBe('dien-rong-phu');
    expect(enemyHitVfxId('hat-bao-tu', 'don')).toBeNull();
  });
  it('mỗi dải trong game khớp a-khung.json (T-107) hoặc b-khung.json (T-120) (số khung, ms, anchor, cỡ ô 30)', () => {
    for (const d of Object.values(VFX).filter((x) => !x.group)) {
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
    expect(cache.stats().entries).toBe(BASE_IDS.length); // không nạp nhóm hang
    layer.play('thuan-hoa', { x: 0, z: 0 });
    layer.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });
  it('preloadGroup("hang") nạp đủ dải hang một lần, dispose trả sạch', () => {
    const { cache, layer } = make();
    layer.preloadGroup('hang');
    layer.preloadGroup('hang');
    expect(cache.stats().entries).toBe(hang.length);
    layer.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });
  it('dải giữ: hết khung thì ở khung cuối tới khi stopHeld; flush nhảy tới khung cuối, không gỡ; lift ghi đè', () => {
    const { cache, layer } = make();
    layer.play('o-gai-dat', { x: 1, z: 2 }, 0, { hold: 'gai:1', lift: 0.9 });
    const mesh = layer.group.children[0] as Mesh;
    const map = (mesh.material as MeshBasicMaterial).map!;
    layer.update(10, cam, 0.057);
    expect(layer.active()).toBe(1);
    expect(layer.heldKeys()).toEqual(['gai:1']);
    expect(mesh.visible).toBe(true);
    expect(map.offset.x).toBeCloseTo(13 / 14);
    layer.flush();
    expect(layer.active()).toBe(1);
    layer.stopHeld('gai:1');
    expect(layer.active()).toBe(0);
    expect(layer.heldKeys()).toEqual([]);
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
    layer.play('o-gai-dat', { x: 1, z: 2 }, 0, { hold: 'gai:2' });
    layer.flush();
    layer.update(0.001, cam, 0.057);
    expect((layer.group.children[0] as Mesh).visible).toBe(true);
    layer.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });
  it('holdFrame: dải giữ không bao giờ hiện khung cao hơn (Ô Gai không che pet)', () => {
    const { cache, layer } = make();
    layer.play('o-gai-dat', { x: 1, z: 2 }, 0, { hold: 'gai:1', holdFrame: 4 });
    const mesh = layer.group.children[0] as Mesh;
    const map = (mesh.material as MeshBasicMaterial).map!;
    for (const sec of [0.9, 0.5, 5]) {
      layer.update(sec, cam, 0.057);
      expect(map.offset.x).toBeLessThanOrEqual(4 / 14 + 1e-9);
    }
    expect(map.offset.x).toBeCloseTo(4 / 14);
    layer.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });
});
