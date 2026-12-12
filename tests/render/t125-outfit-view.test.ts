import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { OUTFITS } from '../../src/core/data/outfits';
import { AssetCache } from '../../src/render/AssetCache';
import { OUTFIT_HEIGHT } from '../../src/render/hero-models';
import { HeroView } from '../../src/render/HeroView';

// T-125. Ba bộ x hai thân: cao đúng cỡ, đứng yên giữ khóa pixel, số lượt vẽ như bộ khởi đầu, đổi bộ không rò cache, khung chuyển động áp được.
const snapshot = (v: HeroView): number[] => {
  const out: number[] = [];
  v.group.updateMatrixWorld(true);
  v.group.traverse((o) => out.push(...o.matrixWorld.elements));
  return out;
};
/** Chữ ký hình học: tổng số đỉnh và hộp bao (hai bộ khác nhau không trùng). */
const shape = (v: HeroView): number[] => {
  let n = 0;
  v.group.traverse((o) => {
    const g = (o as { geometry?: { getAttribute(k: string): { count: number } } }).geometry;
    if (g) n += g.getAttribute('position').count;
  });
  const b = new Box3().setFromObject(v.group);
  return [n, b.max.x, b.max.y, b.max.z, b.min.x, b.min.z];
};
const meshes = (v: HeroView): number => {
  let n = 0;
  v.group.traverse((o) => {
    if ((o as { isMesh?: boolean }).isMesh) n++;
  });
  return n;
};

describe('HeroView theo trang phục', () => {
  for (const body of ['nam', 'nu'] as const) {
    for (const o of OUTFITS) {
      it(`${body}/${o.id}: cao đúng cỡ, <= 6 mesh (ngân sách lượt vẽ), đứng yên giống nhau, đi rồi dừng về đúng tư thế nghỉ`, () => {
        const cache = new AssetCache();
        const v = new HeroView(cache, body, o.id);
        expect(v.outfitId).toBe(o.id);
        expect(meshes(v)).toBeLessThanOrEqual(6);
        v.setPosition(3, 4);
        v.setFacing(1);
        v.update(0.016, false);
        const a = snapshot(v);
        v.update(0.5, false);
        expect(snapshot(v)).toEqual(a);
        for (let i = 0; i < 10; i++) v.update(0.05, true);
        expect(snapshot(v)).not.toEqual(a);
        for (let i = 0; i < 60; i++) v.update(0.05, false);
        expect(snapshot(v)).toEqual(a);
        const box = new Box3().setFromObject(v.group);
        expect(box.max.y).toBeGreaterThan(OUTFIT_HEIGHT[o.id][body] - 0.12);
        expect(box.max.y).toBeLessThan(OUTFIT_HEIGHT[o.id][body] + 0.12);
        v.dispose();
        expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
      });
    }
  }

  it('đổi bộ dựng lại mô hình khác, cùng bộ thì giữ nguyên, quay lại bộ cũ không rò tham chiếu', () => {
    const cache = new AssetCache();
    const v = new HeroView(cache, 'nu');
    const base = snapshot(v);
    const shapeBase = shape(v);
    const refs = cache.stats();
    v.setBody('nu', 'nguoi-lang-thang');
    expect(cache.stats()).toEqual(refs);
    v.setBody('nu', 'non-tan-rung');
    expect(v.outfitId).toBe('non-tan-rung');
    expect(shape(v)).not.toEqual(shapeBase);
    const rung = shape(v);
    v.setBody('nu', 'trum-re-dem');
    expect(shape(v)).not.toEqual(rung);
    expect(v.bodyId).toBe('nu');
    v.setBody('nu', 'nguoi-lang-thang');
    expect(cache.stats()).toEqual(refs);
    expect(snapshot(v)).toEqual(base);
    expect(shape(v)).toEqual(shapeBase);
    v.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });

  it('khung chuyển động T-124 áp lên mọi bộ: Đánh làm tay xoay, kết thúc trả về nghỉ (đơn vị hoạt ảnh armR/armL có đủ)', () => {
    for (const o of OUTFITS) {
      const cache = new AssetCache();
      const v = new HeroView(cache, 'nam', o.id);
      v.setPosition(0, 0);
      v.update(0.016, false);
      const rest = snapshot(v);
      v.play('danh');
      for (let i = 0; i < 6; i++) v.update(0.05, false);
      expect(snapshot(v), o.id).not.toEqual(rest);
      for (let i = 0; i < 60; i++) v.update(0.05, false);
      expect(v.action).toBeNull();
      expect(snapshot(v), o.id).toEqual(rest);
      v.dispose();
    }
  });
});
