// Bản chép nguyên từ src/render/duel/pixel.ts của nhánh claude/project-thread-4tftww (commit d3387d4, T-161).
// T-153 dùng chung cho khám phá. Giữ nguyên chữ ký và nội dung: khi gộp hai nhánh chỉ giữ một bản (bản này hoặc bản duel).

// T-161. Nền hiển thị pixel cho trận 1v1, chưa phụ thuộc phong cách hình. Hai nguyên tắc:
// - Nét: mỗi texel luôn chiếm đúng một số nguyên điểm ảnh vật lý, không xoay, không co giãn lẻ, không làm mịn.
// - Mượt: khung hoạt ảnh do họa sĩ quyết định nhịp, còn vị trí được làm tròn theo điểm ảnh vật lý (nhỏ hơn texel nhiều lần).

export interface PixelView {
  /** Số điểm ảnh vật lý cho một texel, luôn nguyên và từ 1 trở lên. */
  k: number;
  /** Phần cảnh nhìn thấy, tính bằng texel. */
  w: number;
  h: number;
  /** Lề điểm ảnh vật lý khi màn lớn hơn phần cảnh đã vẽ. */
  ox: number;
  oy: number;
}

export interface PixelBounds {
  /** Vùng phải luôn thấy đủ (hai pet và bảng HP). */
  minW: number; minH: number;
  /** Vùng đã vẽ; màn không bao giờ lộ ra ngoài. */
  maxW: number; maxH: number;
}

/** Chọn cỡ texel lớn nhất mà vẫn thấy đủ vùng tối thiểu. `devW`, `devH` là cỡ canvas theo điểm ảnh vật lý. */
export function pixelView(devW: number, devH: number, b: PixelBounds): PixelView {
  const k = Math.max(1, Math.floor(Math.min(devW / b.minW, devH / b.minH)));
  const w = Math.min(b.maxW, Math.ceil(devW / k));
  const h = Math.min(b.maxH, Math.ceil(devH / k));
  return { k, w, h, ox: Math.max(0, Math.floor((devW - w * k) / 2)), oy: Math.max(0, Math.floor((devH - h * k) / 2)) };
}

export interface Clip {
  /** Chỉ số khung trong tấm ảnh, theo thứ tự diễn. */
  frames: readonly number[];
  /** Thời lượng từng khung (ms); một số dùng chung cho mọi khung. */
  ms: number | readonly number[];
  loop: boolean;
  /** Vị trí trong `frames` là lúc đòn chạm; dùng để khớp với nhịp trận. */
  hit?: number;
}

/** Tấm khung hình đều nhau, xếp theo hàng từ trái sang phải. `ax`, `ay`: điểm chân trong một khung. */
export interface Sheet { w: number; h: number; ax: number; ay: number; cols: number; clips: Readonly<Record<string, Clip>> }

const msOf = (c: Clip, i: number): number => (typeof c.ms === 'number' ? c.ms : (c.ms[i] ?? 0));
const span = (c: Clip, from: number, to: number): number => {
  let s = 0;
  for (let i = from; i < to; i++) s += msOf(c, i);
  return s;
};

/** Khung cần vẽ sau `t` giây. Hết clip không lặp thì đứng ở khung cuối. */
export function frameAt(c: Clip, t: number): number {
  const total = span(c, 0, c.frames.length);
  let left = Math.max(0, t * 1000);
  if (c.loop && total > 0) left %= total;
  for (let i = 0; i < c.frames.length; i++) {
    left -= msOf(c, i);
    if (left < 0) return c.frames[i]!;
  }
  return c.frames[c.frames.length - 1] ?? 0;
}

/** Như `frameAt`, nhưng dời clip để khung `hit` rơi đúng giây `hitAt` của nhịp trận. Trước khi clip bắt đầu trả null. */
export function frameAtBeat(c: Clip, bt: number, hitAt: number): number | null {
  const start = hitAt - span(c, 0, c.hit ?? 0) / 1000;
  const t = bt - start;
  // Bù sai số số thực: khung đòn phải hiện ngay tại hitAt, không trễ một khung.
  return t < -1e-6 ? null : frameAt(c, t + 1e-6);
}

/** Đổi vị trí texel (có phần lẻ) sang điểm ảnh vật lý đã làm tròn. */
export const snap = (texel: number, k: number): number => Math.round(texel * k);

/** Ô nguồn của một khung trong tấm ảnh. */
export const cell = (s: Sheet, frame: number): readonly [number, number] => [(frame % s.cols) * s.w, Math.floor(frame / s.cols) * s.h];

export class PixelSprite {
  private readonly white: HTMLCanvasElement;

  constructor(private readonly img: HTMLImageElement | HTMLCanvasElement, readonly sheet: Sheet) {
    // Bản trắng cho lúc trúng đòn.
    this.white = document.createElement('canvas');
    this.white.width = img.width;
    this.white.height = img.height;
    const x = this.white.getContext('2d') as CanvasRenderingContext2D;
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#fffaf0';
    x.fillRect(0, 0, img.width, img.height);
  }

  /** `x`, `y`: điểm chân theo texel của cảnh. Ngữ cảnh vẽ phải ở phép biến đổi gốc. */
  draw(c: CanvasRenderingContext2D, v: PixelView, frame: number, x: number, y: number, flash = false): void {
    const { sheet: s } = this;
    const [sx, sy] = cell(s, frame);
    c.imageSmoothingEnabled = false;
    c.drawImage(flash ? this.white : this.img, sx, sy, s.w, s.h, v.ox + snap(x - s.ax, v.k), v.oy + snap(y - s.ay, v.k), s.w * v.k, s.h * v.k);
  }
}
