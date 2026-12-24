// T-163. Bộ vẽ pixel bằng phần mềm cho trận 1v1. Mọi thứ nằm trên một lưới texel, mỗi ô là số thứ tự màu trong bảng 41 màu,
// nên không có nét mờ, màu lạ hay pixel lệch cỡ. Tọa độ theo khung thiết kế 480x270; cảnh rộng hơn khung mỗi bên.

import { DUEL_DESIGN as DESIGN, DUEL_WORLD as WORLD } from '../../game/pixel-view';

const OX = (WORLD.w - DESIGN.w) / 2;
const OY = (WORLD.h - DESIGN.h) / 2;

const HEX = {
  ink: '291f3d', plum: '432944', v0: '55316c', v1: '714194', v2: '9360c1', v3: 'b68aed', pinkv: 'edb6ec', br0: '603441', br1: '885047',
  br2: 'ad6950', br3: 'd69861', sand: 'ebba78', lite: 'ffdc98', crm: 'fff0be', wht: 'fffdf0', yel: 'ffe454', gold: 'ffb525', org: 'f67436',
  red: 'd0493c', wine: '9f3750', cor: 'ff7179', pch: 'ffb6a1', g0: '153e40', g1: '205942', g2: '2b7950', g3: '50963d', g4: '80b533',
  g5: 'acd941', g6: 'd7ed5b', t0: '118579', t1: '2cc498', t2: '80e9bc', t3: 'c7ffe1', sky: 'a8cde0',
  g7: '83c38c', g8: 'b3db91', g9: 'e1f3bb', lemon: 'f6f89f', apri: 'ffab6c', milk: 'ffefca', rose: 'f0555a',
} as const;
export type Hue = keyof typeof HEX;
const NAMES = Object.keys(HEX) as Hue[];
const RGB = NAMES.map((n) => [0, 2, 4].map((i) => parseInt(HEX[n].slice(i, i + 2), 16)) as [number, number, number]);
export const INDEX = Object.fromEntries(NAMES.map((n, i) => [n, i])) as Readonly<Record<Hue, number>>;
/** Ô trong suốt của một mảnh hình. */
export const CLEAR = 255;
const RGBA = new Uint32Array(256);
RGB.forEach(([r, g, b], i) => { RGBA[i] = (255 << 24 | b << 16 | g << 8 | r) >>> 0; });

const nearest = (r: number, g: number, b: number, ban: ReadonlySet<number> | null = null): number => {
  let best = 0;
  let d0 = Infinity;
  RGB.forEach((c, i) => {
    if (ban?.has(i)) return;
    const d = (c[0] - r) ** 2 + 1.4 * (c[1] - g) ** 2 + 0.9 * (c[2] - b) ** 2;
    if (d < d0) { d0 = d; best = i; }
  });
  return best;
};

/** Bảng đổi màu: màu cũ sang màu mới, luôn vẫn trong bảng chung. */
export type Lut = Uint8Array;
const lut = (f: (c: readonly [number, number, number]) => [number, number, number], ban: readonly Hue[] = []): Lut => {
  const no = new Set(ban.map((n) => INDEX[n]));
  const out = new Uint8Array(256).map((_, i) => i);
  RGB.forEach((c, i) => { out[i] = nearest(...f(c), no); });
  return out;
};
export const DARK = lut(([r, g, b]) => [r * 0.66 + 8, g * 0.6, b * 0.74 + 16], ['v0', 'v1', 'v2', 'v3', 'pinkv', 'sky']);
export const LIT = lut(([r, g, b]) => [r * 0.62 + 97, g * 0.62 + 90, b * 0.62 + 65]);
export const swapLut = (map: Partial<Record<Hue, Hue>>): Lut => {
  const out = new Uint8Array(256).map((_, i) => i);
  for (const [a, b] of Object.entries(map) as Array<[Hue, Hue]>) out[INDEX[a]] = INDEX[b];
  return out;
};

/** Mảnh hình đã đổi sang số thứ tự màu. */
export interface Bitmap { w: number; h: number; px: Uint8Array }

/** Đọc ảnh PNG thành số thứ tự màu. */
export async function loadBitmap(url: string): Promise<Bitmap> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const x = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  const px = new Uint8Array(c.width * c.height);
  const seen = new Map<number, number>();
  for (let i = 0; i < px.length; i++) {
    const [r, g, b, a] = [d[i * 4]!, d[i * 4 + 1]!, d[i * 4 + 2]!, d[i * 4 + 3]!];
    if (a < 128) { px[i] = CLEAR; continue; }
    const key = r << 16 | g << 8 | b;
    let n = seen.get(key);
    if (n === undefined) seen.set(key, (n = nearest(r, g, b)));
    px[i] = n;
  }
  return { w: c.width, h: c.height, px };
}

/** Phần nhỏ của một tấm ảnh. */
export function crop(b: Bitmap, x: number, y: number, w: number, h: number): Bitmap {
  const px = new Uint8Array(w * h);
  for (let r = 0; r < h; r++) px.set(b.px.subarray((y + r) * b.w + x, (y + r) * b.w + x + w), r * w);
  return { w, h, px };
}

export interface BlitOptions {
  /** Vẽ cả hình bằng một màu (chớp trắng, bóng đổi pet). */
  solid?: Hue | null;
  /** Tỉ lệ còn lại 0..1, tan theo ô chấm thay cho độ mờ. */
  keep?: number;
  /** Co giãn theo điểm (`cx`, `cy`) của hình; chỉ dùng cho khoảnh khắc hiện ra. */
  scale?: number;
  cx?: number;
  cy?: number;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export class Raster {
  readonly px = new Uint8Array(WORLD.w * WORLD.h);

  copy(b: Uint8Array): void {
    this.px.set(b);
  }

  dot(x: number, y: number, c: Hue): void {
    const X = Math.floor(x) + OX;
    const Y = Math.floor(y) + OY;
    if (X >= 0 && Y >= 0 && X < WORLD.w && Y < WORLD.h) this.px[Y * WORLD.w + X] = INDEX[c];
  }

  rect(x: number, y: number, w: number, h: number, c: Hue): void {
    for (let r = 0; r < h; r++) for (let q = 0; q < w; q++) this.dot(x + q, y + r, c);
  }

  /** Duyệt các ô trong hình chữ nhật thiết kế, đã cắt theo mép cảnh. `u`, `v` là tọa độ thiết kế. */
  private each(x0: number, y0: number, x1: number, y1: number, f: (i: number, u: number, v: number) => void): void {
    const a = Math.max(0, Math.floor(x0) + OX);
    const b = Math.min(WORLD.w - 1, Math.ceil(x1) + OX);
    const c = Math.max(0, Math.floor(y0) + OY);
    const d = Math.min(WORLD.h - 1, Math.ceil(y1) + OY);
    for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) f(y * WORLD.w + x, x - OX, y - OY);
  }

  disc(x: number, y: number, r: number, c: Hue, ry = r): void {
    if (r <= 0 || ry <= 0) return;
    const n = INDEX[c];
    this.each(x - r, y - ry, x + r, y + ry, (i, u, v) => {
      if (((u - x) / r) ** 2 + ((v - y) / ry) ** 2 <= 1) this.px[i] = n;
    });
  }

  /** Vòng dày `k` texel tính vào trong; `sq` < 1 là vòng nằm trên mặt đất. `cut` giữ lại một cung. */
  ring(x: number, y: number, r: number, k: number, c: Hue, sq = 1, cut: ((angle: number) => boolean) | null = null): void {
    if (r <= 0 || k <= 0) return;
    const n = INDEX[c];
    this.each(x - r, y - r * sq, x + r, y + r * sq, (i, u, v) => {
      const dy = (v - y) / sq;
      const d = Math.hypot(u - x, dy);
      if (d <= r && d > r - k && (!cut || cut(Math.atan2(dy, u - x)))) this.px[i] = n;
    });
  }

  poly(pts: ReadonlyArray<readonly [number, number]>, c: Hue): void {
    const n = INDEX[c];
    let top = Infinity;
    let end = -Infinity;
    for (const p of pts) { top = Math.min(top, p[1]); end = Math.max(end, p[1]); }
    const xs: number[] = [];
    for (let y = Math.max(-OY, Math.round(top)); y <= Math.min(DESIGN.h + OY - 1, Math.round(end)); y++) {
      xs.length = 0;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[i]!;
        const [bx, by] = pts[j]!;
        if (ay <= y !== by <= y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const a = Math.max(-OX, Math.round(xs[i]!));
        const b = Math.min(DESIGN.w + OX - 1, Math.round(xs[i + 1]!));
        for (let x = a; x <= b; x++) this.px[(y + OY) * WORLD.w + x + OX] = n;
      }
    }
  }

  star(x: number, y: number, r: number, r2: number, n: number, a: number, c: Hue): void {
    if (r < 0.6) return;
    this.poly(Array.from({ length: n * 2 }, (_, i) => {
      const k = a + (i * Math.PI) / n;
      const d = i % 2 ? r2 : r;
      return [x + Math.cos(k) * d, y + Math.sin(k) * d] as const;
    }), c);
  }

  /** Đổi màu trong một hình tròn; vành ngoài rải ô bàn cờ để vùng sáng tan dần. */
  glow(x: number, y: number, r: number, table: Lut, solid = r - 3): void {
    this.each(x - r, y - r, x + r, y + r, (i, u, v) => {
      const d = Math.hypot(u - x, v - y);
      if (d < solid || (d < r && ((u + v) & 1) === 0)) this.px[i] = table[this.px[i]!]!;
    });
  }

  remap(table: Lut): void {
    for (let i = 0; i < this.px.length; i++) this.px[i] = table[this.px[i]!]!;
  }

  /** `x`, `y`: góc trên trái của hình theo tọa độ thiết kế. */
  blit(b: Bitmap, x: number, y: number, o: BlitOptions = {}): void {
    const { solid = null, keep = 1, scale = 1, cx = 0, cy = 0 } = o;
    if (keep <= 0 || scale <= 0) return;
    const one = solid ? INDEX[solid] : -1;
    const x0 = Math.round(x + cx * (1 - scale)) + OX;
    const y0 = Math.round(y + cy * (1 - scale)) + OY;
    const w = Math.round(b.w * scale);
    const h = Math.round(b.h * scale);
    for (let r = Math.max(0, -y0); r < Math.min(h, WORLD.h - y0); r++) {
      const sy = scale === 1 ? r : Math.min(b.h - 1, Math.floor((r + 0.5) / scale));
      for (let q = Math.max(0, -x0); q < Math.min(w, WORLD.w - x0); q++) {
        const c = b.px[sy * b.w + (scale === 1 ? q : Math.min(b.w - 1, Math.floor((q + 0.5) / scale)))]!;
        if (c === CLEAR || (keep < 1 && BAYER[(r & 3) * 4 + (q & 3)]! >= keep * 16)) continue;
        this.px[(y0 + r) * WORLD.w + x0 + q] = one < 0 ? c : one;
      }
    }
  }

  /** Chép phần nhìn thấy ra ảnh. `dx`, `dy`: độ rung, tính bằng texel. Ngoài mép cảnh thì soi gương, không bao giờ trống. */
  present(out: Uint32Array, w: number, h: number, dx: number, dy: number): void {
    const x0 = Math.floor((WORLD.w - w) / 2) + dx;
    const y0 = Math.floor((WORLD.h - h) / 2) + dy;
    const cols = Int32Array.from({ length: w }, (_, q) => mirror(x0 + q, WORLD.w));
    for (let r = 0; r < h; r++) {
      const s = mirror(y0 + r, WORLD.h) * WORLD.w;
      for (let q = 0; q < w; q++) out[r * w + q] = RGBA[this.px[s + cols[q]!]!]!;
    }
  }
}
const mirror = (i: number, n: number): number => (i < 0 ? -1 - i : i >= n ? 2 * n - 1 - i : i);

/** Ô của cảnh theo tọa độ thiết kế, để sửa thẳng nền (thác chảy ngược). */
export const cellAt = (x: number, y: number): number => (y + OY) * WORLD.w + x + OX;
