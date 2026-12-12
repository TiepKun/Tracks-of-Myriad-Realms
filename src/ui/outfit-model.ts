import { heroOutfit, outfitRows } from '../core/state/outfit';
import type { OutfitRow } from '../core/state/outfit';
import type { OutfitId } from '../core/data/outfits';
import type { GameState, HeroBody } from '../core/state/types';

// T-125. Mô hình thuần cho màn Tủ đồ: đọc `GameState`, không giữ luật (mở khóa nằm ở core/data/outfits).
export interface OutfitView {
  body: HeroBody;
  rows: OutfitRow[];
  worn: OutfitId;
}

export function outfitView(state: GameState): OutfitView {
  const p = state.persistent;
  return { body: p.hero?.body ?? 'nam', rows: outfitRows(p), worn: heroOutfit(p.hero) };
}

/** Phím trên màn Tủ đồ: ←/→ dời ô chọn (vòng), Enter mặc, Esc đóng. null = không xử lý. */
export function outfitKey(index: number, count: number, code: string): number | 'wear' | 'close' | null {
  if (count <= 0) return code === 'Escape' ? 'close' : null;
  if (code === 'ArrowLeft') return (index + count - 1) % count;
  if (code === 'ArrowRight') return (index + 1) % count;
  if (code === 'Enter' || code === 'NumpadEnter') return 'wear';
  if (code === 'Escape') return 'close';
  return null;
}

/** Lời nhắn khi chọn một bộ: đang mặc, mặc được, hay lý do khóa. */
export function outfitNote(row: OutfitRow): string {
  if (!row.unlocked) return `${row.name} chưa mở: ${row.lockedText}.`;
  if (row.worn) return `Đang mặc ${row.name}.`;
  return `Nhấn Enter để mặc ${row.name}.`;
}
