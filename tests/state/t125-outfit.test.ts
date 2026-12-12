import { describe, expect, it } from 'vitest';
import { OUTFITS, isOutfitUnlocked } from '../../src/core/data/outfits';
import { heroOutfit, outfitRows } from '../../src/core/state/outfit';
import { createInitialState } from '../../src/core/state/initial';
import type { GameState } from '../../src/core/state/types';
import { ok, reason, run } from '../helpers/t039';

// T-125. Lệnh SetOutfit và luật mở khóa trang phục (T-105 C). Mở khóa suy từ cờ, không có danh sách "đã mở" trong bản lưu.
const withHero = (over: Partial<GameState['persistent']> = {}): GameState => {
  const s = createInitialState();
  return { ...s, persistent: { ...s.persistent, hero: { body: 'nam', calling: 'do-dau', outfit: 'nguoi-lang-thang' }, ...over } };
};
const tamed = ['tamed:gap-nam-o'];

describe('T-125 luật mở khóa', () => {
  it('Người Lang Thang luôn mở; Nón Tán Rừng mở khi có cờ tamed:*; Trùm Rễ Đêm khóa tới khi có cờ Hang Rễ Gai', () => {
    expect(isOutfitUnlocked('nguoi-lang-thang', [])).toBe(true);
    expect(isOutfitUnlocked('non-tan-rung', [])).toBe(false);
    expect(isOutfitUnlocked('non-tan-rung', ['nhan-bo-den'])).toBe(false);
    expect(isOutfitUnlocked('non-tan-rung', ['tamed:'])).toBe(false); // cờ rỗng không tính
    expect(isOutfitUnlocked('non-tan-rung', tamed)).toBe(true);
    expect(isOutfitUnlocked('trum-re-dem', tamed)).toBe(false);
    expect(isOutfitUnlocked('trum-re-dem', ['vao-hang-re-gai'])).toBe(true);
  });

  it('outfitRows: đủ ba bộ theo thứ tự, bộ khóa có lý do tiếng Việt, đúng một bộ đang mặc', () => {
    const rows = outfitRows(withHero().persistent);
    expect(rows.map((r) => r.id)).toEqual(OUTFITS.map((o) => o.id));
    expect(rows.map((r) => r.unlocked)).toEqual([true, false, false]);
    expect(rows.filter((r) => r.worn).map((r) => r.id)).toEqual(['nguoi-lang-thang']);
    expect(rows[1]?.lockedText).toBe('Mở khi thuần hóa pet đầu tiên');
    expect(rows[2]?.lockedText).toBe('Mở ở Hang Rễ Gai');
    expect(rows[0]?.lockedText).toBe('');
    expect(outfitRows(withHero({ flags: tamed }).persistent)[1]?.unlocked).toBe(true);
  });

  it('hero chưa có trường outfit (bản lưu cũ) coi là bộ khởi đầu', () => {
    expect(heroOutfit({ body: 'nu', calling: 'do-dau' })).toBe('nguoi-lang-thang');
    expect(heroOutfit(null)).toBe('nguoi-lang-thang');
  });
});

describe('T-125 SetOutfit', () => {
  it('đổi sang bộ đã mở: một lần ghi, sự kiện outfit-set, không đụng phần khác', () => {
    const s = withHero({ flags: tamed });
    const r = ok(s, { kind: 'SetOutfit', outfitId: 'non-tan-rung' });
    expect(r.persist).toBe(true);
    expect(r.events).toEqual([{ kind: 'outfit-set', outfitId: 'non-tan-rung' }]);
    expect(r.state.persistent.hero).toEqual({ body: 'nam', calling: 'do-dau', outfit: 'non-tan-rung' });
    expect({ ...r.state.persistent, hero: null }).toEqual({ ...s.persistent, hero: null });
    // Mặc lại bộ khởi đầu và mặc lại đúng bộ đang mặc (không ghi).
    const back = ok(r.state, { kind: 'SetOutfit', outfitId: 'nguoi-lang-thang' });
    expect(heroOutfit(back.state.persistent.hero)).toBe('nguoi-lang-thang');
    const same = ok(r.state, { kind: 'SetOutfit', outfitId: 'non-tan-rung' });
    expect(same.persist).toBe(false);
    expect(same.events).toEqual([]);
  });

  it('bộ còn khóa bị từ chối kèm lý do, bản lưu không đổi', () => {
    expect(reason(withHero(), { kind: 'SetOutfit', outfitId: 'non-tan-rung' })).toContain('Mở khi thuần hóa pet đầu tiên');
    expect(reason(withHero({ flags: tamed }), { kind: 'SetOutfit', outfitId: 'trum-re-dem' })).toContain('Mở ở Hang Rễ Gai');
  });

  it('từ chối: chưa có hero, id lạ, đang trận hoặc chờ thuần hóa', () => {
    reason(createInitialState(), { kind: 'SetOutfit', outfitId: 'nguoi-lang-thang' });
    expect(run(withHero(), { kind: 'SetOutfit', outfitId: 'ao-giap' as never }).ok).toBe(false);
    expect(run(withHero(), { kind: 'SetOutfit', outfitId: '__proto__' as never }).ok).toBe(false);
    const pending = withHero({ flags: tamed, pendingTaming: { encounterId: 'gap-nam-o', speciesId: 'nam-o', wrongTries: 0 } });
    reason(pending, { kind: 'SetOutfit', outfitId: 'non-tan-rung' });
  });
});
