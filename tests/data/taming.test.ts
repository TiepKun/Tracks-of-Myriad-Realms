import { describe, expect, it } from 'vitest';
import { SPECIES } from '../../src/core/data/species';
import { TAMINGS } from '../../src/core/data/taming';
import type { TamingDef } from '../../src/core/data/types';
import { validateData, validateTamings } from '../../src/core/data/validate-data';

const correctOf = (id: string) => TAMINGS[id]!.actions.find((a) => a.correct)!.id;
const clone = (): Record<string, TamingDef> => structuredClone(TAMINGS);

describe('dữ liệu thuần hóa', () => {
  it('hợp lệ và loài trỏ đúng', () => {
    expect(validateData()).toEqual([]);
    expect(SPECIES['nam-o']!.tamingId).toBe('thuan-nam-o');
    expect(SPECIES['oc-bac-thang']!.tamingId).toBe('thuan-oc-bac-thang');
    expect(SPECIES['cu-la-ban']!.tamingId).toBe('thuan-cu-la-ban');
    expect(SPECIES['bo-den']!.tamingId).toBeUndefined();
  });

  it('hành động đúng khớp GDD', () => {
    expect(correctOf('thuan-nam-o')).toBe('che-bang-la');
    expect(correctOf('thuan-oc-bac-thang')).toBe('ke-thanh-go');
    expect(correctOf('thuan-cu-la-ban')).toBe('doi-manh-quang');
  });

  it('định dạng: kebab-case, phản hồi <= 90 ký tự', () => {
    for (const t of Object.values(TAMINGS)) {
      for (const a of t.actions) {
        expect(a.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
        expect(a.feedback.length).toBeLessThanOrEqual(90);
      }
    }
  });

  it('bắt lỗi: thiếu taming', () => {
    const t = clone();
    delete t['thuan-nam-o'];
    expect(validateTamings(t, SPECIES).join('\n')).toContain('tamingId "thuan-nam-o" không tồn tại');
  });

  it('bắt lỗi: hai đáp án đúng', () => {
    const t = clone();
    t['thuan-nam-o']!.actions[1]!.correct = true;
    expect(validateTamings(t, SPECIES).join('\n')).toContain('đúng 1 hành động correct');
  });

  it('bắt lỗi: id hành động trùng, sai số lượng, speciesId lạ', () => {
    const t = clone();
    t['thuan-nam-o']!.actions[1]!.id = t['thuan-nam-o']!.actions[0]!.id;
    t['thuan-oc-bac-thang']!.actions.pop();
    t['thuan-cu-la-ban']!.speciesId = 'khong-co';
    const e = validateTamings(t, SPECIES).join('\n');
    expect(e).toContain('trùng');
    expect(e).toContain('đúng 3 hành động');
    expect(e).toContain('speciesId "khong-co"');
  });
});
