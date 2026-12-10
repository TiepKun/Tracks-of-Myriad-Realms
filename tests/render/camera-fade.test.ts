import { describe, expect, it } from 'vitest';
import { clampDist, smoothTo } from '../../src/render/CameraRig';
import { FADE_OPACITY, pickOccluders, stepOpacity } from '../../src/render/OcclusionFader';

describe('CameraRig nội suy', () => {
  it('không phụ thuộc FPS: 60x16.7ms ~ 30x33.3ms', () => {
    let a = 0;
    for (let i = 0; i < 60; i++) a = smoothTo(a, 10, 8, 0.0167);
    let b = 0;
    for (let i = 0; i < 30; i++) b = smoothTo(b, 10, 8, 0.0333);
    expect(Math.abs(a - b)).toBeLessThan(0.01);
    expect(a).toBeGreaterThan(9.9);
  });
  it('dt=0 đứng yên; zoom kẹp [14,22]', () => {
    expect(smoothTo(3, 10, 8, 0)).toBe(3);
    expect(clampDist(5)).toBe(14);
    expect(clampDist(99)).toBe(22);
    expect(clampDist(18)).toBe(18);
  });
});

describe('OcclusionFader logic', () => {
  const occ = (o: { occ: boolean }) => o.occ;
  it('chỉ chọn vật có cờ che và gần hơn đích', () => {
    const a = { occ: true };
    const b = { occ: false };
    const c = { occ: true };
    const hits = [
      { object: a, distance: 5 },
      { object: b, distance: 6 },
      { object: c, distance: 20 },
      { object: a, distance: 7 },
    ];
    expect(pickOccluders(hits, 18, occ)).toEqual([a]);
  });
  it('opacity về 0,35 trong 0,15 s rồi về 1', () => {
    let o = 1;
    for (let i = 0; i < 9; i++) o = stepOpacity(o, FADE_OPACITY, 0.0167);
    expect(o).toBeCloseTo(FADE_OPACITY, 5);
    expect(stepOpacity(1, FADE_OPACITY, 0.075)).toBeCloseTo(0.675, 5);
    for (let i = 0; i < 20; i++) o = stepOpacity(o, 1, 0.0167);
    expect(o).toBe(1);
  });
});
