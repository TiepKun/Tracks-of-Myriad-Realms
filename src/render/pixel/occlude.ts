// T-153. Vật che làm mờ trong cảnh pixel 2D (quyết định camera "vật che làm mờ"; T-012 "nhân vật luôn thấy được").
// Giống OcclusionFader của cảnh 3D: vật vẽ sau Nhà Chinh Phục (ở 2D xét cả pet đi theo) mà che một phần đáng kể của
// hình thì mờ xuống FADE_OPACITY trong FADE_SEC (src/render/fade.ts). Phần bị che đo theo mặt nạ đục từng texel, đúng
// hình vẽ chứ không theo khung chữ nhật, nên vật chỉ chạm khung người ở phần trong suốt không làm mờ.

/** Mặt nạ đục của một tấm ảnh: `data[y·w + x]` là 1 khi texel đó đục (alpha > 0). */
export interface AlphaMask {
  w: number;
  h: number;
  data: Uint8Array;
}

/** Một khung hình đặt trong cảnh: ô nguồn (sx, sy, w, h) trong mặt nạ, góc trên trái (x, y) theo texel nguyên của cảnh. */
export interface Placed {
  mask: AlphaMask;
  sx: number;
  sy: number;
  w: number;
  h: number;
  x: number;
  y: number;
}

/** Vật che phủ từ chừng này phần texel đục của người trở lên thì mờ đi. Ít hơn thì chỉ khuất chân hoặc vành mũ. */
export const FADE_COVER = 0.2;

/** Mặt nạ đục từ điểm ảnh RGBA (ImageData.data). */
export function maskFromRGBA(w: number, h: number, rgba: ArrayLike<number>): AlphaMask {
  const data = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) data[i] = (rgba[i * 4 + 3] ?? 0) > 0 ? 1 : 0;
  return { w, h, data };
}

const opaqueAt = (p: Placed, x: number, y: number): boolean => {
  const u = x - p.x;
  const v = y - p.y;
  if (u < 0 || v < 0 || u >= p.w || v >= p.h) return false;
  const mx = p.sx + u;
  const my = p.sy + v;
  if (mx >= p.mask.w || my >= p.mask.h) return false;
  return p.mask.data[my * p.mask.w + mx] === 1;
};

/** Số texel đục của khung hình. */
export function opaqueCount(p: Placed): number {
  let n = 0;
  for (let v = 0; v < p.h; v++) for (let u = 0; u < p.w; u++) if (opaqueAt(p, p.x + u, p.y + v)) n++;
  return n;
}

/** Số texel đục của `target` nằm dưới texel đục của `over`. */
export function coveredCount(target: Placed, over: Placed): number {
  const x0 = Math.max(target.x, over.x);
  const y0 = Math.max(target.y, over.y);
  const x1 = Math.min(target.x + target.w, over.x + over.w);
  const y1 = Math.min(target.y + target.h, over.y + over.h);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (opaqueAt(target, x, y) && opaqueAt(over, x, y)) n++;
  return n;
}

/** Phần (0..1) texel đục của `target` bị `over` che. `opaque` là opaqueCount(target) nếu đã có sẵn. */
export function coverFraction(target: Placed, over: Placed, opaque = opaqueCount(target)): number {
  return opaque > 0 ? coveredCount(target, over) / opaque : 0;
}
