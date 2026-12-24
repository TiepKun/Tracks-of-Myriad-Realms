import type { Hue, Raster } from './raster';

// T-163. Hiệu ứng chiêu bằng pixel: mảng màu phẳng nhiều lớp, viền mực. Không giữ trạng thái: cùng tham số luôn ra cùng hình,
// nên một khung hình bất kỳ vẽ lại được. Tọa độ theo khung thiết kế 480x270.

export type P2 = readonly [number, number];

export const clamp = (k: number): number => Math.min(1, Math.max(0, k));
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
export const mixP = (a: P2, b: P2, k: number): P2 => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
/** Bước trơn 0→1 khi t đi từ a tới z. */
export const ease = (a: number, z: number, t: number): number => {
  const k = clamp((t - a) / (z - a));
  return k * k * (3 - 2 * k);
};
/** Lên từ a tới b, giữ, xuống từ c tới d. */
export const hold = (a: number, b: number, c: number, d: number, t: number): number => ease(a, b, t) * (1 - ease(c, d, t));
/** Số giả ngẫu nhiên cố định theo chỉ số (0..1). */
export const rs = (n: number): number => {
  const v = Math.sin(n * 127.1 + 31.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Ngôi sao có viền mực. */
export function inkStar(r: Raster, x: number, y: number, R: number, r2: number, n: number, a: number, c: Hue): void {
  if (R < 1) return;
  r.star(x, y, R + 1.6, r2 + 1.6, n, a, 'ink');
  r.star(x, y, R, r2, n, a, c);
}

/** Vệt chém lưỡi liềm nhiều lớp màu; `k` 0..1 là độ mở, `w` bề dày. */
export function slash(r: Raster, x: number, y: number, R: number, a: number, span: number, w: number, cols: readonly [Hue, Hue, Hue]): void {
  const layer = (rr: number, sp: number, ww: number, c: Hue): void => {
    const pts: P2[] = [];
    for (let i = 0; i <= 16; i++) {
      const q = a - sp / 2 + (sp * i) / 16;
      pts.push([x + Math.cos(q) * rr, y + Math.sin(q) * rr * 0.85]);
    }
    for (let i = 16; i >= 0; i--) {
      const q = a - sp / 2 + (sp * i) / 16;
      const d = rr - ww * Math.sin((Math.PI * i) / 16);
      pts.push([x + Math.cos(q) * d, y + Math.sin(q) * d * 0.85]);
    }
    r.poly(pts, c);
  };
  layer(R + 1.6, span * 1.04, w + 3.2, 'ink');
  layer(R, span, w, cols[0]);
  layer(R * 0.98, span * 0.88, w * 0.66, cols[1]);
  layer(R * 0.96, span * 0.72, w * 0.32, cols[2]);
}

/** Kim la bàn lớn của Kim Xoáy. */
export function needle(r: Raster, x: number, y: number, s: number, a: number): void {
  const c = Math.cos(a);
  const n = Math.sin(a);
  const q = (u: number, v: number): P2 => [x + u * c - v * n, y + u * n + v * c];
  const L = 22 * s;
  const B = 5.5 * s;
  r.poly([q(L + 2.5, 0), q(0, B + 2.2), q(-L - 2.5, 0), q(0, -B - 2.2)], 'ink');
  r.poly([q(L, 0), q(0, B), q(0, -B)], 'gold');
  r.poly([q(L, 0), q(0, -B), q(0, 0)], 'crm');
  r.poly([q(-L, 0), q(0, B), q(0, -B)], 'red');
  r.poly([q(-L, 0), q(0, -B), q(0, 0)], 'org');
  r.disc(x, y, 1.6 * s + 0.6, 'wht');
}

/** Nổ trúng đòn. `t`: giây kể từ lúc trúng. */
export function burst(r: Raster, x: number, y: number, t: number, big: number, cols: readonly [Hue, Hue]): void {
  if (t < 0 || t > 0.42) return;
  const k = t / 0.42;
  if (t < 0.2) {
    const s = big * (0.55 + 1.1 * (1 - (1 - t / 0.2) ** 2));
    const n = Math.floor(t * 25);
    for (const [m, c] of [[1.12, 'ink'], [1, cols[0]], [0.74, cols[1]], [0.46, 'wht']] as const) r.star(x, y, s * m, s * m * 0.46, 7, n * 0.4, c);
  }
  r.ring(x, y, big * (1 + 2.1 * k), Math.max(1, 4 * (1 - k)), cols[1]);
  for (let i = 0; i < 16; i++) {
    const a = i * 0.393 + rs(i);
    const d = big * (0.6 + k * (1.6 + rs(i + 9) * 1.6));
    const s = Math.max(1, Math.round(4 * (1 - k)));
    r.rect(x + Math.cos(a) * d, y + Math.sin(a) * d + k * k * 18, s, s, cols[i % 2]!);
  }
}

/** Tia sáng từ a tới b, chạm đích lúc `hit`. */
export function beam(r: Raster, a: P2, b: P2, t: number, hit: number, s: number, cols: readonly [Hue, Hue, Hue, Hue]): void {
  if (t < hit - 0.14 || t >= hit + 0.3) return;
  const k = ease(hit - 0.14, hit - 0.01, t);
  const e = ease(hit + 0.12, hit + 0.3, t);
  const p = mixP(a, b, e * 0.9);
  const q = mixP(a, b, k);
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  if (len < 2) return;
  const ux = (q[0] - p[0]) / len;
  const uy = (q[1] - p[1]) / len;
  const W = 8.5 * s * (1 - e * 0.75);
  for (const [m, c] of [[1.22, 'ink'], [1, cols[0]], [0.72, cols[1]], [0.5, cols[2]], [0.3, cols[3]]] as const) {
    const up: P2[] = [];
    const down: P2[] = [];
    for (let u = 0; u <= len + 3; u += 3) {
      const d = Math.min(u, len);
      const w = (W + 1.6 * Math.sin(d * 0.32 - t * 60)) * m;
      up.push([p[0] + ux * d - uy * w, p[1] + uy * d + ux * w]);
      down.unshift([p[0] + ux * d + uy * w, p[1] + uy * d - ux * w]);
    }
    r.poly([...up, ...down], c);
  }
  r.disc(a[0], a[1], 11 * s * (1 - e), cols[2]);
  r.disc(a[0], a[1], 8 * s * (1 - e), cols[3]);
}

/** Hạt sáng hút về một điểm khi tụ lực; `k`: 0..1. */
export function gather(r: Raster, x: number, y: number, t: number, k: number, R: number, cols: readonly Hue[], count = 18): void {
  if (k <= 0.05) return;
  for (let i = 0; i < count; i++) {
    const u = (t * 1.9 + rs(i)) % 1;
    const a = rs(i + 5) * 6.283 + t;
    const d = (1 - u) * R;
    const s = u < 0.5 && k > 0.4 ? 2 : 1;
    r.rect(x + Math.cos(a) * d, y + Math.sin(a) * d, s, s, cols[i % cols.length]!);
  }
}

/** Chùm sáng tụ trước khi bắn tia. */
export function charge(r: Raster, x: number, y: number, t: number, k: number, cols: readonly [Hue, Hue]): void {
  if (k <= 0.05) return;
  const n = Math.floor(t * 18);
  r.star(x, y, 27 * k, 6 * k, 4, n * 0.5, cols[0]);
  r.star(x, y, 20 * k, 6 * k, 4, n * 0.5 + 0.4, cols[1]);
  r.disc(x, y, 8 * k + (n % 2), 'wht');
}

export const THORN = ['cor', 'wine', 'pch'] as const satisfies readonly Hue[];
export const ROOT = ['br1', 'plum', 'cor'] as const satisfies readonly Hue[];
/** Gai hoặc rễ nhọn mọc từ đất, `k`: 0..1 chiều cao. Màu: thân, mặt tối, cạnh sáng. */
export function thorn(r: Raster, x: number, y: number, h: number, lean: number, k: number, cols: readonly [Hue, Hue, Hue]): void {
  if (k <= 0.05) return;
  const w = Math.max(2, h * 0.17);
  const tx = x + lean * k;
  const ty = y - h * k;
  r.poly([[x - w - 1.4, y + 1], [tx, ty - 2.5], [x + w + 1.4, y + 1]], 'ink');
  r.poly([[x - w, y], [tx, ty], [x + w, y]], cols[0]);
  r.poly([[x + w * 0.1, y], [tx, ty], [x + w, y]], cols[1]);
  r.poly([[x - w, y], [tx, ty], [x - w * 0.55, y]], cols[2]);
}

/** Vòng sóng nằm trên mặt đất; thưa dần khi `k` xuống 0. */
export function groundRing(r: Raster, x: number, y: number, R: number, w: number, c: Hue, k: number): void {
  if (k <= 0.05 || w <= 0) return;
  r.ring(x, y, R, Math.max(1.5, w), c, 0.26, k >= 0.75 ? null : (a) => (Math.floor((a + 3.15) * 9) % 4) / 4 < k);
}

/** Vạch tốc độ tụ về một điểm. */
export function speedLines(r: Raster, x: number, y: number, r0: number, c: Hue, seed: number): void {
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283 + rs(i + seed) * 0.16;
    const w = 0.012 + rs(i + 9 + seed) * 0.016;
    const d = r0 * (1 + rs(i + 5 + seed) * 0.6);
    r.poly([[x + Math.cos(a) * d, y + Math.sin(a) * d], [x + Math.cos(a - w) * 420, y + Math.sin(a - w) * 420], [x + Math.cos(a + w) * 420, y + Math.sin(a + w) * 420]], c);
  }
}

/** Đốm sáng bốn cánh. */
export function spark(r: Raster, x: number, y: number, s: number, c: Hue): void {
  for (let i = -s; i <= s; i++) {
    r.dot(x + i, y, Math.abs(i) < s ? 'wht' : c);
    r.dot(x, y + i, Math.abs(i) < s ? 'wht' : c);
  }
}
