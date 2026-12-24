import type { PixelView } from './pixel';

// T-153. Phép chiếu 2.5D 3/4 trên xuống cho cảnh pixel 2D (kiểu C-kham-pha.png của T-161): sàn vẽ nghiêng (trục z co
// lại), vật dựng đứng giữ nguyên chiều cao. Tọa độ vùng là mét trên mặt XZ (core/world/region.ts), gốc ở góc vùng.
//
//   texel_x = left + x · ppmX
//   texel_y = top + z · ppmZ − cao · ppmY
//
// Ảnh nền của phòng (scripts/pixel/xuat-phong-mau.py) vẽ theo đúng các số này; test room-atlas so hai bên.

export interface RoomProjection {
  /** Texel cho một mét theo x (ngang màn). */
  ppmX: number;
  /** Texel cho một mét theo z (sâu, đã co lại vì sàn nghiêng). */
  ppmZ: number;
  /** Texel cho một mét chiều cao (vật dựng đứng). */
  ppmY: number;
  /** Vị trí texel của góc vùng (x = 0, z = 0) trong ảnh nền: lề tây và lề bắc (chỗ vẽ vách). */
  left: number;
  top: number;
  /** Cỡ ảnh nền đã vẽ (texel). Camera không bao giờ lộ ra ngoài. */
  w: number;
  h: number;
}

/** Phòng Cửa Rễ 20 × 28 m: 32 texel/m ngang, 24 texel/m sâu (sàn co 3/4), lề 64/112/64/48. */
export const ROOM_PROJ: RoomProjection = { ppmX: 32, ppmZ: 24, ppmY: 32, left: 64, top: 112, w: 768, h: 832 };

export interface Texel {
  x: number;
  y: number;
}

/** Điểm vùng (mét) ở độ cao `height` (mét) → texel trong ảnh nền. Không làm tròn (làm tròn lúc vẽ, theo điểm ảnh vật lý). */
export function toTexel(p: { x: number; z: number }, proj: RoomProjection, height = 0): Texel {
  return { x: proj.left + p.x * proj.ppmX, y: proj.top + p.z * proj.ppmZ - height * proj.ppmY };
}

/** Ngược của `toTexel` trên mặt sàn (độ cao 0). */
export function fromTexel(t: Texel, proj: RoomProjection): { x: number; z: number } {
  return { x: (t.x - proj.left) / proj.ppmX, z: (t.y - proj.top) / proj.ppmZ };
}

/** Phần chiều cao khung nhìn nằm trên điểm chân nhân vật (người đứng hơi dưới giữa màn, thấy đủ đầu và phía trước). */
export const CAMERA_FOOT = 0.58;

/**
 * Góc trên trái của khung nhìn (texel, có phần lẻ) khi bám theo `focus`, kẹp trong ảnh nền để không lộ ngoài phòng.
 * Làm tròn theo điểm ảnh vật lý (bội của 1/k) để mọi lớp dời cùng một bước; `wholeTexel` làm tròn theo texel.
 */
export function cameraAt(focus: Texel, v: PixelView, proj: RoomProjection, wholeTexel = false): Texel {
  const clamp = (n: number, span: number, total: number): number => (span >= total ? (total - span) / 2 : Math.min(Math.max(n, 0), total - span));
  const x = clamp(focus.x - v.w / 2, v.w, proj.w);
  const y = clamp(focus.y - v.h * CAMERA_FOOT, v.h, proj.h);
  const step = wholeTexel ? 1 : v.k;
  return { x: Math.round(x * step) / step, y: Math.round(y * step) / step };
}
