// T-153. Chép từ tests/duel/pixel.test.ts của nhánh claude/project-thread-4tftww (cùng API src/render/pixel/pixel.ts).
import { describe, expect, it } from 'vitest';
import { cell, frameAt, frameAtBeat, pixelView, snap } from '../../../src/render/pixel/pixel';
import type { Clip } from '../../../src/render/pixel/pixel';

const B = { minW: 480, minH: 270, maxW: 720, maxH: 400 };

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

describe('nhịp khung', () => {
  const danh: Clip = { frames: [4, 5, 6, 7], ms: [100, 100, 50, 150], loop: false, hit: 2 };
  it('lặp và dừng ở khung cuối', () => {
    const nghi: Clip = { frames: [0, 1, 2, 3], ms: 120, loop: true };
    expect([0, 0.13, 0.37, 0.49].map((t) => frameAt(nghi, t))).toEqual([0, 1, 3, 0]);
    expect(frameAt(danh, 9)).toBe(7);
  });
  it('khung đòn rơi đúng lúc trận trừ HP', () => {
    expect(frameAtBeat(danh, 0.549, 0.55)).toBe(5);
    expect(frameAtBeat(danh, 0.55, 0.55)).toBe(6);
    expect(frameAtBeat(danh, 0.3, 0.55)).toBeNull();
  });
  it('vị trí mượt hơn texel nhưng vẫn trúng điểm ảnh', () => {
    expect([10, 10.25, 10.5, 10.74].map((x) => snap(x, 4))).toEqual([40, 41, 42, 43]);
    expect(cell({ w: 96, h: 80, ax: 48, ay: 78, cols: 4, clips: {} }, 6)).toEqual([192, 80]);
  });
});
