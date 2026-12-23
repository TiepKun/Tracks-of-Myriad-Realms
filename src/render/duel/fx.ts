// T-159. Hình hiệu ứng vẽ tay kiểu anime (mảng phẳng nhiều lớp), dùng chung cho mọi chiêu. Không giữ trạng thái: cùng tham số
// luôn ra cùng hình, nên một khung hình bất kỳ vẽ lại được.

export type Ctx = CanvasRenderingContext2D;
export type P2 = readonly [number, number];

export const INK = '#2a0f24';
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

function path(x: Ctx, pts: readonly P2[]): void {
  x.beginPath();
  pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
  x.closePath();
}

export function star(x: Ctx, X: number, Y: number, R: number, r: number, n: number, a: number, c: string, jag = 0): void {
  x.fillStyle = c;
  x.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const k = a + (i * Math.PI) / n;
    const d = (i % 2 ? r : R) * (1 + (jag && !(i % 2) ? (rs(i + jag) - 0.5) * 0.7 : 0));
    if (i) x.lineTo(X + Math.cos(k) * d, Y + Math.sin(k) * d);
    else x.moveTo(X + Math.cos(k) * d, Y + Math.sin(k) * d);
  }
  x.closePath();
  x.fill();
}

/** Vệt chém lưỡi liềm. */
export function slash(x: Ctx, X: number, Y: number, R: number, a: number, span: number, w: number, c: string): void {
  const pts: P2[] = [];
  for (let i = 0; i <= 24; i++) {
    const k = a - span / 2 + (span * i) / 24;
    pts.push([X + Math.cos(k) * R, Y + Math.sin(k) * R * 0.8]);
  }
  for (let i = 24; i >= 0; i--) {
    const k = a - span / 2 + (span * i) / 24;
    const d = R - w * Math.sin((Math.PI * i) / 24);
    pts.push([X + Math.cos(k) * d, Y + Math.sin(k) * d * 0.8]);
  }
  x.fillStyle = c;
  path(x, pts);
  x.fill();
}

/** Kim la bàn lớn của Kim Xoáy. */
export function spear(x: Ctx, X: number, Y: number, s: number, a: number): void {
  x.save();
  x.translate(X, Y);
  x.rotate(a);
  x.scale(s, s);
  x.lineJoin = 'round';
  path(x, [[92, 0], [0, 24], [-92, 0], [0, -24]]);
  x.lineWidth = 7;
  x.strokeStyle = INK;
  x.stroke();
  const faces: ReadonlyArray<readonly [P2, P2, string]> = [
    [[92, 0], [0, 24], '#ff8f2b'], [[92, 0], [0, -24], '#fff6cf'], [[-92, 0], [0, 24], '#c9343f'], [[-92, 0], [0, -24], '#ff6a4d'],
  ];
  for (const [p, q, c] of faces) {
    path(x, [p, q, [0, 0]]);
    x.fillStyle = c;
    x.fill();
  }
  x.restore();
}

/** Vạch tốc độ tụ về một điểm. */
export function speedLines(x: Ctx, X: number, Y: number, r0: number, c: string, alpha: number): void {
  x.save();
  x.globalAlpha *= alpha;
  x.fillStyle = c;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * 6.283 + rs(i) * 0.1;
    const w = 0.008 + rs(i + 9) * 0.02;
    const r = r0 * (1 + rs(i + 5) * 0.7);
    path(x, [[X + Math.cos(a) * r, Y + Math.sin(a) * r], [X + Math.cos(a - w) * 1500, Y + Math.sin(a - w) * 1500], [X + Math.cos(a + w) * 1500, Y + Math.sin(a + w) * 1500]]);
    x.fill();
  }
  x.restore();
}

/** Nổ trúng đòn. `t`: giây kể từ lúc trúng. */
export function burst(x: Ctx, X: number, Y: number, t: number, S: number, cols: readonly [string, string]): void {
  const k = t / 0.62;
  if (k < 0 || k > 1) return;
  const fr = Math.floor(k * 14);
  const g = ease(-0.05, 0.25, k);
  x.save();
  x.globalAlpha = 1 - ease(0.35, 0.62, k);
  star(x, X, Y, S * 1.3 * g, S * 0.42 * g, 9, 0.3 + fr * 0.4, cols[0], fr + 1);
  star(x, X, Y, S * 0.98 * g, S * 0.36 * g, 9, 0.1 + fr * 0.4, cols[1], fr + 3);
  star(x, X, Y, S * 0.66 * g, S * 0.3 * g, 8, fr * 0.5, '#fff', fr + 5);
  x.globalAlpha = 1 - k;
  x.strokeStyle = '#fff8dc';
  x.lineWidth = 16 * (1 - k);
  x.beginPath();
  x.ellipse(X, Y, S * (0.5 + 1.9 * ease(0, 1, k)), S * (0.36 + 1.3 * ease(0, 1, k)), 0, 0, 7);
  x.stroke();
  x.restore();
  for (let i = 0; i < 22; i++) {
    const a = rs(i + 2) * 6.283;
    const d = S * (0.5 + rs(i + 40) * 2) * ease(-0.1, 1, k) * 1.1;
    const r = (9 + rs(i + 7) * 15) * (1 - k);
    const px = X + Math.cos(a) * d;
    const py = Y + Math.sin(a) * d + k * k * 60;
    star(x, px, py, r * 2.1, r * 0.5, 2, a, cols[i % 2]!);
    star(x, px, py, r * 1.3, r * 0.3, 2, a, '#fff');
  }
}

function jagged(x: Ctx, a: P2, b: P2, w: number, c: string, ph: number): void {
  const n = 14;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l;
  const ny = dx / l;
  const up: P2[] = [];
  const down: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const base = w * (0.5 + 0.7 * k) * (i === 0 ? 0.5 : 1);
    const u = base * (1 + (rs(i * 3.1 + ph) - 0.5) * 0.55);
    const v = base * (1 + (rs(i * 5.3 + ph + 9) - 0.5) * 0.55);
    up.push([a[0] + dx * k + nx * u, a[1] + dy * k + ny * u]);
    down.unshift([a[0] + dx * k - nx * v, a[1] + dy * k - ny * v]);
  }
  x.fillStyle = c;
  path(x, [...up, ...down]);
  x.fill();
}

/** Tia sáng từ a tới b, chạm đích lúc `hit`. */
export function beam(x: Ctx, a: P2, b: P2, t: number, hit: number, s: number, cols: readonly [string, string, string]): void {
  if (t < hit - 0.14 || t >= hit + 0.44) return;
  const g = ease(hit - 0.14, hit, t);
  const o = 1 - ease(hit + 0.2, hit + 0.44, t);
  const e = mixP(a, b, g);
  const ph = Math.floor(t * 24);
  jagged(x, a, e, s * 42 * o, cols[0], ph);
  jagged(x, a, e, s * 30 * o, cols[1], ph + 2);
  jagged(x, a, e, s * 17 * o, cols[2], ph + 4);
  for (let i = 0; i < 9; i++) {
    const p = mixP(a, b, ((rs(i) + t * 3) % 1) * g);
    star(x, p[0], p[1] + (rs(i + ph) - 0.5) * 110 * s, 20 * s, 4 * s, 2, 2.8, '#fff3b0');
  }
}

/** Hạt sáng hút về một điểm khi tụ lực; `k`: 0..1. */
export function gather(x: Ctx, X: number, Y: number, t: number, k: number, R: number, cols: readonly [string, string]): void {
  if (k <= 0.01) return;
  for (let i = 0; i < 16; i++) {
    const q = (rs(i) + t * 2.2) % 1;
    const a = rs(i + 20) * 6.283;
    const r = (1 - q) * R;
    star(x, X + Math.cos(a) * r, Y + Math.sin(a) * r, (16 * q + 4) * k, 3 * k, 2, a, cols[i % 2]!);
  }
}

/** Gai nhọn mọc từ đất, `k`: 0..1 chiều cao. */
export function thorn(x: Ctx, X: number, Y: number, h: number, lean: number, k: number, cols: readonly [string, string, string]): void {
  if (k <= 0) return;
  const w = h * 0.2;
  const tip: P2 = [X + lean * k, Y - h * k];
  x.lineJoin = 'round';
  path(x, [[X - w, Y], tip, [X + w, Y + 2]]);
  x.strokeStyle = cols[2];
  x.lineWidth = 6;
  x.stroke();
  x.fillStyle = cols[0];
  x.fill();
  path(x, [[X + w * 0.1, Y + 2], tip, [X + w, Y + 2]]);
  x.fillStyle = cols[1];
  x.fill();
}

/** Vòng sóng nằm trên mặt đất. */
export function groundRing(x: Ctx, X: number, Y: number, r: number, w: number, c: string, alpha: number): void {
  if (alpha <= 0 || w <= 0) return;
  x.save();
  x.globalAlpha *= alpha;
  x.strokeStyle = c;
  x.lineWidth = w;
  x.beginPath();
  x.ellipse(X, Y, r, r * 0.22, 0, 0, 7);
  x.stroke();
  x.restore();
}
