import type { EnemyVariant } from '../../core/data/types';
import metaJson from '../../assets/duel-px/pets.json';
import sheetUrl from '../../assets/duel-px/pets.png';
import { CLEAR, crop, INDEX, loadBitmap, swapLut } from './raster';
import type { Bitmap, Lut } from './raster';

// T-163. Pet pixel ghép từ các mảnh trong một tấm ảnh. Mảnh chỉ dời, trượt hàng, trượt cột theo số nguyên texel, nên chuyển
// động nào cũng giữ nguyên từng pixel đã vẽ, không nhòe và không thủng lỗ.

export type Facing = 'sau' | 'truoc';
/** Tư thế một mảnh, đơn vị texel và độ. */
export interface PartPose {
  rot?: number; dx?: number; dy?: number;
  /** Trượt cột: mỗi texel cách khớp theo chiều ngang thì dời dọc bấy nhiêu. */
  vy?: number;
  /** Trượt hàng: mỗi texel cách khớp theo chiều dọc thì dời ngang bấy nhiêu. */
  hx?: number;
  /** Cánh vươn cong: độ nâng ở chóp (texel) và độ khép vào thân. */
  bend?: readonly [lift: number, fold: number];
}
export type Pose = Readonly<Record<string, PartPose>>;

interface PartMeta { n: string; a: number[]; p: number[]; o: number[] }
const META = metaJson as Readonly<Record<string, readonly PartMeta[]>>;
interface Part { n: string; bmp: Bitmap; px: number; py: number; ox: number; oy: number }

/** Khung ghép: đủ rộng cho cánh Cú vươn hết cỡ. Điểm chân ở (FX, FY). */
const BW = 290;
const BH = 232;
export const FOOT = { x: 146, y: 206 } as const;

const TAINT: Readonly<Record<string, Lut>> = {
  'bo-den': swapLut({ t0: 'v0', t1: 'v2', t2: 'v3', t3: 'pinkv', g0: 'ink', g7: 'v2', g8: 'pinkv', g9: 'pinkv', yel: 'cor', gold: 'rose' }),
  'nam-o': swapLut({ rose: 'v2', red: 'v1', wine: 'v0', cor: 'v3', pch: 'pinkv', g0: 'ink', g1: 'ink', g2: 'plum', g3: 'v0', g4: 'wine', g5: 'cor', g6: 'pch' }),
};
/** Gai hồng trên bản Nhiễm Gai: [mảnh, x, y từ điểm chân, góc, dài]. */
const THORNS: Readonly<Record<string, ReadonlyArray<readonly [string, number, number, number, number]>>> = {
  'nam-o/truoc': [['cap', -21, -86, -34, 15], ['cap', 2, -97, -4, 19], ['cap', 28, -86, 32, 15], ['face', 11, -30, 60, 9]],
  'bo-den/truoc': [['main', -2, -59, 10, 13], ['main', 14, -55, 36, 11], ['main', -36, -52, -48, 10], ['lamp', 33, -76, 14, 12]],
};
const TAN = Math.PI / 360;

export class PetRig {
  private readonly buf: Bitmap = { w: BW, h: BH, px: new Uint8Array(BW * BH) };
  private readonly thorns: ReadonlyArray<readonly [string, number, number, number, number]>;

  constructor(private readonly key: string, private readonly parts: readonly Part[], tainted: boolean) {
    this.thorns = tainted ? (THORNS[key] ?? []) : [];
  }

  /**
   * Ghép một khung hình; kết quả dùng chung bộ nhớ, vẽ xong mới ghép khung kế. `lean`: ngả người (độ, dương là sang phải);
   * `squash`: bẹp xuống khi chạm đất, từ 0.8 tới 1. `shut`: nhắm mắt.
   */
  compose(pose: Pose, lean = 0, squash = 1, shut = false): Bitmap {
    const { px } = this.buf;
    px.fill(CLEAR);
    const k = Math.tan((lean * Math.PI) / 180);
    const put = (x: number, y: number, c: number): void => {
      const Y = FOOT.y + Math.round(y * squash);
      const X = FOOT.x + x + Math.round(-y * k);
      if (X >= 0 && Y >= 0 && X < BW && Y < BH) px[Y * BW + X] = c;
    };
    for (const p of this.parts) {
      const q = pose[p.n] ?? {};
      let rot = (q.rot ?? 0) % 360;
      if (rot > 180) rot -= 360;
      if (rot < -180) rot += 360;
      const dx = Math.round(q.dx ?? 0) + p.ox;
      const dy = Math.round(q.dy ?? 0) + p.oy;
      const { w, h, px: src } = p.bmp;
      const u0 = p.px - p.ox;
      const v0 = p.py - p.oy;
      if (Math.abs(rot) > 45) {
        const c = Math.cos(rot * 2 * TAN);
        const s = Math.sin(rot * 2 * TAN);
        const r = Math.ceil(Math.hypot(Math.max(Math.abs(u0), Math.abs(u0 + w)), Math.max(Math.abs(v0), Math.abs(v0 + h))));
        for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
          const u = Math.round(x * c + y * s) - u0;
          const v = Math.round(y * c - x * s) - v0;
          if (u < 0 || v < 0 || u >= w || v >= h) continue;
          const col = src[v * w + u]!;
          if (col !== CLEAR) put(x + dx, y + dy, col);
        }
      } else {
        const a = Math.tan(rot * TAN);
        const s = Math.sin(rot * 2 * TAN);
        const { vy = 0, hx = 0, bend } = q;
        for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
          const col = src[v * w + u]!;
          if (col === CLEAR) continue;
          let x = u + u0;
          let y = v + v0;
          if (rot) {
            x -= Math.round(a * y);
            y += Math.round(s * x);
            x -= Math.round(a * y);
          }
          if (vy) y += Math.round(vy * x);
          if (hx) x += Math.round(hx * y);
          if (bend) {
            const far = Math.abs(x) / 74;
            y += Math.round(bend[0] * far ** 1.25);
            x -= Math.sign(x) * Math.round(bend[1] * far * far * 9);
          }
          put(x + dx, y + dy, col);
        }
      }
      for (const t of this.thorns) if (t[0] === p.n) this.thorn(t, p, rot, dx, dy, put);
    }
    if (this.key === 'bo-den/truoc') {
      this.closeGaps();
      if (shut) this.closeEyes(pose, put);
    }
    return this.buf;
  }

  private thorn(t: readonly [string, number, number, number, number], p: Part, rot: number, dx: number, dy: number, put: (x: number, y: number, c: number) => void): void {
    const c = Math.cos(rot * 2 * TAN);
    const s = Math.sin(rot * 2 * TAN);
    const u = t[1] - p.ox;
    const v = t[2] - p.oy;
    const bx = Math.round(u * c - v * s) + dx;
    const by = Math.round(u * s + v * c) + dy;
    const a = ((t[3] + rot) * Math.PI) / 180;
    const len = t[4];
    const half = len * 0.24;
    for (let y = -len - 3; y <= len; y++) for (let x = -len - 3; x <= len + 3; x++) {
      const up = x * Math.sin(a) - y * Math.cos(a);
      const side = x * Math.cos(a) + y * Math.sin(a);
      if (up < -2 || up > len + 1.5) continue;
      const w = half * (1 - Math.max(0, up) / len);
      if (up <= len && Math.abs(side) <= w) put(bx + x, by + y, INDEX[side < -w * 0.3 ? 'pch' : side < w * 0.3 ? 'cor' : 'wine']);
      else if (Math.abs(side) <= w + 1.3) put(bx + x, by + y, INDEX.ink);
    }
  }

  /** Vá khe một texel do cánh và đèn rung lệch nhau. */
  private closeGaps(): void {
    const { px } = this.buf;
    for (let i = BW; i < px.length - BW; i++) {
      if (px[i] === CLEAR && px[i - BW] !== CLEAR && px[i + BW] !== CLEAR) px[i] = px[i - BW]!;
    }
  }

  private closeEyes(pose: Pose, put: (x: number, y: number, c: number) => void): void {
    const q = pose.main ?? {};
    const dx = Math.round(q.dx ?? 0);
    const dy = Math.round(q.dy ?? 0);
    for (const x0 of [-29, -13]) for (let y = -46; y <= -37; y++) for (let x = 0; x <= 10; x++) {
      const lid = (y === -40 && x > 0 && x < 10) || (y === -41 && (x === 1 || x === 9));
      put(x0 + x + dx, y + dy, INDEX[lid ? 'ink' : 'wht']);
    }
  }
}

let sheet: Promise<Bitmap> | null = null;
const loadSheet = (): Promise<Bitmap> => (sheet ??= loadBitmap(sheetUrl).catch((e: unknown) => {
  sheet = null; // lần vào trận sau được thử lại
  throw e;
}));

export async function loadRig(speciesId: string, facing: Facing, variant: EnemyVariant): Promise<PetRig> {
  const key = `${speciesId}/${facing}`;
  const meta = META[key];
  if (!meta) throw new Error(`Chưa có hình ${facing} của "${speciesId}".`);
  const atlas = await loadSheet();
  const taint = variant === 'nhiem-gai' ? TAINT[speciesId] : undefined; // Lõi Gai vốn đã là gai, không nhuộm thêm
  return new PetRig(key, meta.map((m) => {
    const bmp = crop(atlas, m.a[0]!, m.a[1]!, m.a[2]!, m.a[3]!);
    if (taint) bmp.px.forEach((c, i) => { if (c !== CLEAR) bmp.px[i] = taint[c]!; });
    return { n: m.n, bmp, px: m.p[0]!, py: m.p[1]!, ox: m.o[0]!, oy: m.o[1]! };
  }), taint !== undefined);
}

