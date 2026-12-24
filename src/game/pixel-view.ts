// T-163. Phần nhìn của sân pixel: mỗi texel luôn chiếm đúng một số nguyên điểm ảnh vật lý, nên cạnh pixel không bao giờ nhòe.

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

/** Khung thiết kế và phần cảnh đã vẽ của trận 1v1, tính bằng texel. Sân và bảng HP dùng chung để khớp cỡ pixel. */
export const DUEL_DESIGN = { w: 480, h: 270 } as const;
export const DUEL_WORLD = { w: 688, h: 384 } as const;
/** Chiều cao cho phép thiếu vài hàng trời để màn laptop có thanh trình duyệt vẫn được cỡ texel lớn. Màn rộng quá cảnh thì sân soi gương hai mép. */
export const DUEL_BOUNDS: PixelBounds = { minW: DUEL_DESIGN.w, minH: 256, maxW: DUEL_WORLD.w * 1.5, maxH: DUEL_WORLD.h * 1.5 };

/** Phần nhìn của trận theo cửa sổ hiện tại. */
export function duelView(): PixelView & { dpr: number } {
  const dpr = window.devicePixelRatio || 1;
  return { ...pixelView(Math.round(window.innerWidth * dpr), Math.round(window.innerHeight * dpr), DUEL_BOUNDS), dpr };
}

/** Chọn cỡ texel lớn nhất mà vẫn thấy đủ vùng tối thiểu. `devW`, `devH` là cỡ màn theo điểm ảnh vật lý. */
export function pixelView(devW: number, devH: number, b: PixelBounds): PixelView {
  const k = Math.max(1, Math.floor(Math.min(devW / b.minW, devH / b.minH)));
  const w = Math.min(b.maxW, Math.ceil(devW / k));
  const h = Math.min(b.maxH, Math.ceil(devH / k));
  return { k, w, h, ox: Math.max(0, Math.floor((devW - w * k) / 2)), oy: Math.max(0, Math.floor((devH - h * k) / 2)) };
}
