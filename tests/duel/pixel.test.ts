import { describe, expect, it } from 'vitest';
import { DUEL_BOUNDS as B, pixelView } from '../../src/game/pixel-view';

describe('pixelView', () => {
  it.each([[1280, 720], [1920, 1080], [2560, 1440], [2532, 1170], [1024, 768], [844, 390], [1720, 720], [390, 844], [2048, 1536]])('%ix%i: texel nguyên, không lộ mép, thấy đủ vùng tối thiểu', (w, h) => {
    const v = pixelView(w, h, B);
    expect(Number.isInteger(v.k) && v.k >= 1).toBe(true);
    expect(v.w).toBeLessThanOrEqual(B.maxW);
    expect(v.h).toBeLessThanOrEqual(B.maxH);
    if (w >= B.minW && h >= B.minH) {
      expect(v.w).toBeGreaterThanOrEqual(B.minW);
      expect(v.h).toBeGreaterThanOrEqual(B.minH);
    }
    expect(Number.isInteger(v.ox) && Number.isInteger(v.oy)).toBe(true);
  });
  it('màn 1080p cho texel 4, 4K cho texel 8', () => {
    expect(pixelView(1920, 1080, B)).toEqual({ k: 4, w: 480, h: 270, ox: 0, oy: 0 });
    expect(pixelView(3840, 2160, B).k).toBe(8);
  });
});
