import { describe, expect, it } from 'vitest';
import { AssetCache } from '../../src/render/AssetCache';
import { PetView, stepAmp } from '../../src/render/pets/PetView';

// T-111. Mô hình pet: đứng yên thì hai khung giống hệt (khóa pixel), đi thì có nhịp, dispose trả hết cache.
const snapshot = (v: PetView): number[] => {
  const out: number[] = [];
  v.group.updateMatrixWorld(true);
  v.group.traverse((o) => out.push(...o.matrixWorld.elements));
  return out;
};

describe('PetView', () => {
  for (const id of ['nam-o', 'bo-den', 'cu-la-ban', 'oc-bac-thang']) {
    it(`${id}: đứng yên hai khung giống nhau, đi thì khác, dispose sạch cache`, () => {
      const cache = new AssetCache();
      const v = new PetView(cache, id);
      v.update(3, 4, 1, 0.016, false);
      const a = snapshot(v);
      v.update(3, 4, 1, 0.016, false);
      v.update(3, 4, 1, 0.5, false);
      expect(snapshot(v)).toEqual(a);
      for (let i = 0; i < 10; i++) v.update(3, 4, 1, 0.05, true);
      expect(snapshot(v)).not.toEqual(a);
      for (let i = 0; i < 60; i++) v.update(3, 4, 1, 0.05, false); // dừng: về đúng tư thế nghỉ
      expect(snapshot(v)).toEqual(a);
      v.dispose();
      expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
    });
  }

  it('stepAmp không phụ thuộc cách chia dt và về đúng 0 khi dừng', () => {
    let one = stepAmp(0, true, 0.2);
    let two = stepAmp(stepAmp(0, true, 0.1), true, 0.1);
    expect(one).toBeCloseTo(two, 10);
    for (let i = 0; i < 100; i++) one = stepAmp(one, false, 0.05);
    two = stepAmp(two, false, 5);
    expect(one).toBe(0);
    expect(two).toBe(0);
  });
});
