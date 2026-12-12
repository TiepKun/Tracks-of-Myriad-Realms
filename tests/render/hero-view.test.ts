import { describe, expect, it } from 'vitest';
import { AssetCache } from '../../src/render/AssetCache';
import { HERO_HEIGHT } from '../../src/render/hero-models';
import { HeroView } from '../../src/render/HeroView';
import { heroSelectKey } from '../../src/ui/HeroSelect';
import { Box3 } from 'three';

// T-118. Mô hình nhân vật: đứng yên hai khung giống hệt (khóa pixel), đi thì có nhịp, nam/nữ khác nhau, đổi thân và dispose không rò cache.
const snapshot = (v: HeroView): number[] => {
  const out: number[] = [];
  v.group.updateMatrixWorld(true);
  v.group.traverse((o) => out.push(...o.matrixWorld.elements));
  return out;
};

describe('HeroView', () => {
  for (const body of ['nam', 'nu'] as const) {
    it(`${body}: đứng yên giống nhau, đi thì khác, dừng về đúng tư thế nghỉ, cao đúng cỡ, dispose sạch cache`, () => {
      const cache = new AssetCache();
      const v = new HeroView(cache, body);
      v.setPosition(3, 4);
      v.setFacing(1);
      v.update(0.016, false);
      const a = snapshot(v);
      v.update(0.016, false);
      v.update(0.5, false);
      expect(snapshot(v)).toEqual(a);
      for (let i = 0; i < 10; i++) v.update(0.05, true);
      expect(snapshot(v)).not.toEqual(a);
      for (let i = 0; i < 60; i++) v.update(0.05, false);
      expect(snapshot(v)).toEqual(a);
      const box = new Box3().setFromObject(v.group);
      expect(box.max.y).toBeGreaterThan(HERO_HEIGHT[body] - 0.15);
      expect(box.max.y).toBeLessThan(HERO_HEIGHT[body] + 0.15);
      v.dispose();
      expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
    });
  }

  it('nam và nữ là hai mô hình riêng; đổi thân dựng lại và không rò, cùng thân thì giữ nguyên', () => {
    const cache = new AssetCache();
    const v = new HeroView(cache, 'nam');
    const nam = snapshot(v);
    const refsNam = cache.stats();
    v.setBody('nam');
    expect(cache.stats()).toEqual(refsNam);
    v.setBody('nu');
    expect(v.bodyId).toBe('nu');
    expect(snapshot(v)).not.toEqual(nam);
    v.setBody('nam');
    expect(cache.stats()).toEqual(refsNam); // quay lại nam: cùng số tham chiếu như ban đầu
    expect(snapshot(v)).toEqual(nam);
    v.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });
});

describe('heroSelectKey', () => {
  it('←/→ đổi và vòng qua nam/nữ, Enter bắt đầu, phím khác bỏ qua', () => {
    expect(heroSelectKey('nam', 'ArrowRight')).toBe('nu');
    expect(heroSelectKey('nu', 'ArrowRight')).toBe('nam');
    expect(heroSelectKey('nam', 'ArrowLeft')).toBe('nu');
    expect(heroSelectKey('nu', 'ArrowLeft')).toBe('nam');
    expect(heroSelectKey('nu', 'Enter')).toBe('start');
    expect(heroSelectKey('nam', 'NumpadEnter')).toBe('start');
    expect(heroSelectKey('nam', 'KeyE')).toBeNull();
  });
});
