import { CLEAR, INDEX } from './raster';
import type { Bitmap, Hue } from './raster';

// T-163. Số sát thương và chữ nổi: dựng từ phông pixel của trận (nét nằm đúng lưới ở cỡ 16) rồi phóng theo số nguyên.

export const PIXEL_FONT = 'DCVG Pixel';
const cache = new Map<string, Bitmap>();

/** Chữ có viền mực, nửa dưới ngả màu `low`. `size`: số texel cho một ô chữ. Phông chưa tải xong thì trả null. */
export function label(text: string, size: number, top: Hue, low: Hue): Bitmap | null {
  const key = `${size}|${top}|${low}|${text}`;
  const old = cache.get(key);
  if (old) return old;
  if (!document.fonts.check(`700 16px "${PIXEL_FONT}"`, text)) {
    void document.fonts.load(`700 16px "${PIXEL_FONT}"`, text);
    return null;
  }
  const c = document.createElement('canvas');
  const x = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  x.font = `700 16px "${PIXEL_FONT}"`;
  const w = Math.ceil(x.measureText(text).width) + 2;
  c.width = w;
  c.height = 20;
  x.font = `700 16px "${PIXEL_FONT}"`;
  x.fillText(text, 1, 15);
  const d = x.getImageData(0, 0, w, 20).data;
  const W = w * size + 4;
  const H = 20 * size + 4;
  const px = new Uint8Array(W * H).fill(CLEAR);
  const on = (u: number, v: number): boolean => u >= 0 && v >= 0 && u < w && v < 20 && d[(v * w + u) * 4 + 3]! > 127;
  const paint = (grow: number): void => {
    for (let v = 0; v < 20; v++) for (let u = 0; u < w; u++) {
      if (!on(u, v)) continue;
      for (let b = -grow; b < size + grow; b++) for (let a = -grow; a < size + grow; a++) {
        px[(v * size + b + 2) * W + u * size + a + 2] = INDEX[grow ? 'ink' : v >= 11 ? low : top];
      }
    }
  };
  paint(2);
  paint(0);
  const out = { w: W, h: H, px };
  if (cache.size > 200) cache.clear();
  cache.set(key, out);
  return out;
}
