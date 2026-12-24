import { describe, expect, it } from 'vitest';
import { HRG_CUA_RE } from '../../../src/core/data/regions/hang-re-gai';
import { pixelView } from '../../../src/render/pixel/pixel';
import { cameraAt, CAMERA_FOOT, fromTexel, ROOM_PROJ, toTexel } from '../../../src/render/pixel/project';

// T-153. Phép chiếu 3/4 của phòng pixel 2D và camera bám người không lộ ngoài ảnh đã vẽ.

const B = { minW: 480, minH: 270, maxW: ROOM_PROJ.w, maxH: ROOM_PROJ.h };

describe('toTexel', () => {
  it('góc vùng ở lề tây/bắc, x giãn 32 texel/m, z co 24 texel/m, cao dựng 32 texel/m', () => {
    expect(toTexel({ x: 0, z: 0 }, ROOM_PROJ)).toEqual({ x: 64, y: 112 });
    expect(toTexel({ x: 10, z: 21 }, ROOM_PROJ)).toEqual({ x: 384, y: 616 });
    expect(toTexel({ x: 1, z: 1 }, ROOM_PROJ, 1)).toEqual({ x: 96, y: 104 });
  });
  it('fromTexel là nghịch đảo trên mặt sàn', () => {
    for (const p of [{ x: 0.35, z: 27.65 }, { x: 12.3, z: 4.4 }, { x: 19.65, z: 0.35 }]) {
      const back = fromTexel(toTexel(p, ROOM_PROJ), ROOM_PROJ);
      expect(back.x).toBeCloseTo(p.x, 9);
      expect(back.z).toBeCloseTo(p.z, 9);
    }
  });
  it('ảnh nền phủ trọn phòng Cửa Rễ kèm lề vẽ vách', () => {
    const far = toTexel({ x: HRG_CUA_RE.size.w, z: HRG_CUA_RE.size.d }, ROOM_PROJ);
    expect(far.x).toBeLessThan(ROOM_PROJ.w);
    expect(far.y).toBeLessThan(ROOM_PROJ.h);
    // Cao người (56 texel) đứng sát vách bắc vẫn nằm trong ảnh.
    expect(toTexel({ x: 10, z: 0.35 }, ROOM_PROJ).y - 56).toBeGreaterThanOrEqual(0);
  });
});

describe('cameraAt', () => {
  const v = pixelView(1920, 1080, B);
  it('1080p: texel ×4, khung 480 × 270', () => {
    expect(v).toEqual({ k: 4, w: 480, h: 270, ox: 0, oy: 0 });
  });
  it('bám người: chân người ở giữa ngang, dưới giữa dọc', () => {
    const f = toTexel({ x: 10, z: 13 }, ROOM_PROJ);
    const c = cameraAt(f, v, ROOM_PROJ);
    // Sai số tối đa nửa điểm ảnh vật lý (camera làm tròn theo 1/k texel).
    expect(Math.abs(f.x - c.x - v.w / 2)).toBeLessThanOrEqual(0.5 / v.k);
    expect(Math.abs(f.y - c.y - v.h * CAMERA_FOOT)).toBeLessThanOrEqual(0.5 / v.k);
  });
  it('mọi chỗ đứng trong phòng: khung nhìn không lộ ra ngoài ảnh đã vẽ', () => {
    for (const [devW, devH] of [[1920, 1080], [1280, 720], [2560, 1080], [390, 844], [3840, 2160]] as const) {
      const vv = pixelView(devW, devH, B);
      for (const x of [0.35, 5, 10, 15, 19.65]) {
        for (const z of [0.35, 7, 14, 21, 27.65]) {
          const c = cameraAt(toTexel({ x, z }, ROOM_PROJ), vv, ROOM_PROJ);
          expect(c.x).toBeGreaterThanOrEqual(0);
          expect(c.y).toBeGreaterThanOrEqual(0);
          expect(c.x + vv.w).toBeLessThanOrEqual(ROOM_PROJ.w);
          expect(c.y + vv.h).toBeLessThanOrEqual(ROOM_PROJ.h);
        }
      }
    }
  });
  it('làm tròn theo điểm ảnh vật lý (bội 1/k), hoặc theo texel khi chụp', () => {
    const f = { x: 300.37, y: 401.13 };
    const c = cameraAt(f, v, ROOM_PROJ);
    expect(Number.isInteger(c.x * v.k) && Number.isInteger(c.y * v.k)).toBe(true);
    const t = cameraAt(f, v, ROOM_PROJ, true);
    expect(Number.isInteger(t.x) && Number.isInteger(t.y)).toBe(true);
  });
  it('khung nhìn lớn hơn ảnh thì đặt giữa', () => {
    const big = { k: 1, w: 800, h: 900, ox: 0, oy: 0 };
    expect(cameraAt({ x: 10, y: 10 }, big, ROOM_PROJ)).toEqual({ x: -16, y: -34 });
  });
});
