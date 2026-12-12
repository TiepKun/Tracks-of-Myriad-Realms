import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../src/core/state/initial';
import type { GameState } from '../../src/core/state/types';
import { outfitKey, outfitNote, outfitView } from '../../src/ui/outfit-model';

// T-125. Mô hình Tủ đồ: đọc trạng thái, phím và lời nhắn. Luật mở khóa nằm ở core (xem tests/state/t125-outfit.test.ts).
const state = (flags: string[], outfit?: 'nguoi-lang-thang' | 'non-tan-rung'): GameState => {
  const s = createInitialState();
  return { ...s, persistent: { ...s.persistent, flags, hero: { body: 'nu', calling: 'do-dau', ...(outfit ? { outfit } : {}) } } };
};

describe('outfitView', () => {
  it('đủ ba bộ, thân theo bản lưu, bộ đang mặc (bản lưu cũ: bộ khởi đầu)', () => {
    const v = outfitView(state([]));
    expect(v.body).toBe('nu');
    expect(v.rows.map((r) => r.id)).toEqual(['nguoi-lang-thang', 'non-tan-rung', 'trum-re-dem']);
    expect(v.worn).toBe('nguoi-lang-thang');
    expect(outfitView(state(['tamed:gap-nam-o'], 'non-tan-rung')).worn).toBe('non-tan-rung');
  });
});

describe('outfitKey', () => {
  it('←/→ vòng qua các ô, Enter mặc, Esc đóng, phím khác bỏ qua', () => {
    expect(outfitKey(0, 3, 'ArrowRight')).toBe(1);
    expect(outfitKey(2, 3, 'ArrowRight')).toBe(0);
    expect(outfitKey(0, 3, 'ArrowLeft')).toBe(2);
    expect(outfitKey(1, 3, 'Enter')).toBe('wear');
    expect(outfitKey(1, 3, 'NumpadEnter')).toBe('wear');
    expect(outfitKey(1, 3, 'Escape')).toBe('close');
    expect(outfitKey(1, 3, 'KeyE')).toBeNull();
    expect(outfitKey(0, 0, 'Escape')).toBe('close');
    expect(outfitKey(0, 0, 'Enter')).toBeNull();
  });
});

describe('outfitNote', () => {
  it('bộ khóa nêu lý do, bộ đang mặc và bộ mặc được có lời riêng', () => {
    const rows = outfitView(state([])).rows;
    expect(outfitNote(rows[2]!)).toBe('Trùm Rễ Đêm chưa mở: Mở ở Hang Rễ Gai.');
    expect(outfitNote(rows[1]!)).toContain('Mở khi thuần hóa pet đầu tiên');
    expect(outfitNote(rows[0]!)).toBe('Đang mặc Người Lang Thang.');
    const open = outfitView(state(['tamed:gap-nam-o'])).rows;
    expect(outfitNote(open[1]!)).toBe('Nhấn Enter để mặc Nón Tán Rừng.');
  });
});
