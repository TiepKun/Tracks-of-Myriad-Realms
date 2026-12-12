import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { migrate } from '../../src/core/save/migrate';
import { fromSave, serialize, toSave } from '../../src/core/save/serialize';
import { validateSave } from '../../src/core/save/validate';
import { createInitialState } from '../../src/core/state/initial';
import type { GameState } from '../../src/core/state/types';
import { SPECIES } from '../fixtures/species';

// T-125. `hero.outfit` là trường tùy chọn của SaveV1 (không đổi version): bản lưu cũ được gán bộ khởi đầu, giá trị lạ hoặc bộ còn khóa
// bị sửa về bộ khởi đầu, chạy lại validate không đổi gì.
const ctx = { species: SPECIES };
const AT = '2026-12-13T00:00:00.000Z';
const TAMED = ['tamed:gap-nam-o'];

const rawWith = (hero: unknown, flags: string[] = []): Record<string, unknown> => {
  const s = createInitialState();
  const base = JSON.parse(serialize(toSave({ ...s, persistent: { ...s.persistent, hero: { body: 'nu', calling: 'do-dau' } } }, AT))) as Record<string, unknown>;
  return { ...base, hero, flags };
};
const hero = (outfit?: unknown): Record<string, unknown> => ({ body: 'nu', calling: 'do-dau', ...(outfit === undefined ? {} : { outfit }) });

describe('T-125 hero.outfit trong bản lưu', () => {
  it('bản lưu cũ (không có outfit): gán bộ khởi đầu, không báo sửa, chạy lại không đổi', () => {
    const v = validateSave(rawWith(hero()), ctx);
    expect(v.repaired).toEqual([]);
    expect(fromSave(v.save).hero).toEqual({ body: 'nu', calling: 'do-dau', outfit: 'nguoi-lang-thang' });
    const again = validateSave(v.save, ctx);
    expect(again.repaired).toEqual([]);
    expect(again.save).toEqual(v.save);
  });

  it('fixture v1-hop-le (trước T-125): nạp qua migrate + validate được bộ khởi đầu', () => {
    const raw = JSON.parse(readFileSync(join(__dirname, '..', 'fixtures', 'saves', 'v1-hop-le.json'), 'utf8')) as unknown;
    const m = migrate(raw);
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    const v = validateSave(m.save, ctx);
    expect(v.repaired).toEqual([]);
    expect(v.save.hero?.outfit).toBe('nguoi-lang-thang');
  });

  it('bộ đã mở được giữ nguyên qua ghi, di trú, kiểm hợp lệ', () => {
    const s = createInitialState();
    const state: GameState = { ...s, persistent: { ...s.persistent, flags: TAMED, hero: { body: 'nam', calling: 'cham-thu', outfit: 'non-tan-rung' } } };
    const m = migrate(JSON.parse(serialize(toSave(state, AT))));
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    const v = validateSave(m.save, ctx);
    expect(v.repaired).toEqual([]);
    expect(v.save.hero).toEqual({ body: 'nam', calling: 'cham-thu', outfit: 'non-tan-rung' });
    expect(validateSave(v.save, ctx).repaired).toEqual([]);
  });

  it('giá trị lạ: về bộ khởi đầu, có báo, chạy lại không đổi', () => {
    for (const bad of ['ao-giap', 7, null, '', {}, '__proto__']) {
      const v = validateSave(rawWith(hero(bad), TAMED), ctx);
      expect(v.repaired.length, JSON.stringify(bad)).toBe(1);
      expect(v.save.hero?.outfit, JSON.stringify(bad)).toBe('nguoi-lang-thang');
      expect(validateSave(v.save, ctx).repaired).toEqual([]);
    }
  });

  it('bộ còn khóa (sửa tay, hoặc cờ không có): về bộ khởi đầu và báo; bộ mở thì giữ', () => {
    const noFlag = validateSave(rawWith(hero('non-tan-rung'), []), ctx);
    expect(noFlag.repaired.length).toBe(1);
    expect(noFlag.save.hero?.outfit).toBe('nguoi-lang-thang');
    const hood = validateSave(rawWith(hero('trum-re-dem'), TAMED), ctx);
    expect(hood.save.hero?.outfit).toBe('nguoi-lang-thang');
    const hoodOpen = validateSave(rawWith(hero('trum-re-dem'), [...TAMED, 'vao-hang-re-gai']), ctx);
    expect(hoodOpen.repaired).toEqual([]);
    expect(hoodOpen.save.hero?.outfit).toBe('trum-re-dem');
    expect(validateSave(noFlag.save, ctx).repaired).toEqual([]);
  });

  it('chưa có hero (null): vẫn null', () => {
    expect(validateSave(rawWith(null), ctx).save.hero).toBeNull();
  });
});
