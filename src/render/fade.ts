// Nhịp làm mờ vật che dùng chung cho cảnh 3D (OcclusionFader) và cảnh pixel 2D (T-153, RoomView2D).
// Thuần, không import engine, để trang pixel 2D không kéo three vào bundle.

/** Độ đục của vật che khi đang che nhân vật. */
export const FADE_OPACITY = 0.35;
/** Thời gian (giây) đi từ đục hẳn tới FADE_OPACITY. */
export const FADE_SEC = 0.15;

/** Thuần: bước opacity về đích với tốc độ (1-0.35)/0.15 mỗi giây. */
export function stepOpacity(cur: number, target: number, dtSec: number): number {
  const rate = ((1 - FADE_OPACITY) / FADE_SEC) * Math.max(0, dtSec);
  return cur < target ? Math.min(target, cur + rate) : Math.max(target, cur - rate);
}
