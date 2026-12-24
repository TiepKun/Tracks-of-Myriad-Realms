import { describe, expect, it } from 'vitest';
import { FADE_OPACITY, FADE_SEC, stepOpacity } from '../../../src/render/fade';
import { FADE_OPACITY as FADE_3D } from '../../../src/render/OcclusionFader';
import { coveredCount, coverFraction, FADE_COVER, maskFromRGBA, opaqueCount } from '../../../src/render/pixel/occlude';
import type { AlphaMask, Placed } from '../../../src/render/pixel/occlude';

// T-153 (review vừa 1). Vật che làm mờ trong cảnh pixel 2D: đo phần người bị che theo mặt nạ đục từng texel.

/** Mặt nạ từ các dòng chữ: '#' đục, '.' trong suốt. */
const mask = (...rows: string[]): AlphaMask => {
  const w = rows[0]!.length;
  const rgba = rows.flatMap((row) => [...row].flatMap((ch) => [0, 0, 0, ch === '#' ? 255 : 0]));
  return maskFromRGBA(w, rows.length, rgba);
};
const at = (m: AlphaMask, x: number, y: number): Placed => ({ mask: m, sx: 0, sy: 0, w: m.w, h: m.h, x, y });

describe('mặt nạ đục và phần bị che', () => {
  const hero = mask('.##.', '####', '.##.'); // 8 texel đục
  const wall = mask('##', '##', '##', '##');

  it('đếm texel đục theo alpha > 0', () => {
    expect(opaqueCount(at(hero, 0, 0))).toBe(8);
    expect(maskFromRGBA(2, 1, [0, 0, 0, 1, 9, 9, 9, 0]).data).toEqual(new Uint8Array([1, 0]));
  });
  it('chỉ texel đục chồng texel đục mới tính là che (khung chồng mà phần trong suốt thì không)', () => {
    expect(coveredCount(at(hero, 0, 0), at(wall, 2, 0))).toBe(4);
    expect(coverFraction(at(hero, 0, 0), at(wall, 2, 0))).toBeCloseTo(0.5, 9);
    const ring = mask('#..#', '....', '#..#');
    expect(coveredCount(at(hero, 0, 0), at(ring, 0, 0))).toBe(0);
    expect(coveredCount(at(hero, 0, 0), at(wall, 10, 0))).toBe(0);
  });
  it('ô nguồn trong tấm nhiều khung: chỉ đọc đúng khung đang vẽ', () => {
    const sheet = mask('##..', '##..'); // khung 0 đục, khung 1 trong suốt
    const frame1: Placed = { mask: sheet, sx: 2, sy: 0, w: 2, h: 2, x: 0, y: 0 };
    expect(opaqueCount(frame1)).toBe(0);
    expect(coverFraction(frame1, at(wall, 0, 0))).toBe(0);
  });
  it('ngưỡng làm mờ: khuất chân hay vành mũ (dưới 1/5) thì không mờ', () => {
    expect(FADE_COVER).toBeGreaterThan(0.1);
    expect(FADE_COVER).toBeLessThan(0.5);
  });
});

describe('nhịp mờ dùng chung với cảnh 3D', () => {
  it('cùng hằng số với OcclusionFader', () => {
    expect(FADE_OPACITY).toBe(FADE_3D);
  });
  it('đi từ 1 tới FADE_OPACITY trong FADE_SEC, rồi về lại 1', () => {
    expect(stepOpacity(1, FADE_OPACITY, FADE_SEC)).toBeCloseTo(FADE_OPACITY, 9);
    expect(stepOpacity(1, FADE_OPACITY, FADE_SEC / 2)).toBeCloseTo((1 + FADE_OPACITY) / 2, 9);
    expect(stepOpacity(FADE_OPACITY, 1, FADE_SEC)).toBeCloseTo(1, 9);
  });
});
