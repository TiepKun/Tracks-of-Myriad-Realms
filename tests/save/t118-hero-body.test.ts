import { describe, expect, it } from 'vitest';
import { migrate } from '../../src/core/save/migrate';
import { fromSave, serialize, toSave } from '../../src/core/save/serialize';
import { validateSave } from '../../src/core/save/validate';
import { createInitialState } from '../../src/core/state/initial';
import type { HeroBody } from '../../src/core/state/types';
import { SPECIES } from '../fixtures/species';

// T-118. Giới tính Nhà Chinh Phục nằm sẵn trong bản lưu v1 (`hero.body`): không đổi schema, không đổi version.
// Hai mô hình riêng (nam/nữ) đọc từ trường này; bản lưu hỏng hoặc thiếu trường không được để lại nhân vật dở dang.
const ctx = { species: SPECIES };
const AT = '2026-12-13T00:00:00.000Z';

const saveWith = (hero: unknown): unknown => {
  const s = createInitialState();
  const raw = JSON.parse(serialize(toSave({ ...s, persistent: { ...s.persistent, hero: { body: 'nam', calling: 'do-dau' } } }, AT)));
  return { ...raw, hero };
};

describe('T-118 giới tính trong bản lưu', () => {
  for (const body of ['nam', 'nu'] as HeroBody[]) {
    it(`${body}: ghi, di trú, kiểm hợp lệ, nạp lại cho đúng thân, không sửa gì`, () => {
      const s = createInitialState();
      const state = { ...s, persistent: { ...s.persistent, hero: { body, calling: 'cham-thu' as const } } };
      const m = migrate(JSON.parse(serialize(toSave(state, AT))));
      expect(m.ok).toBe(true);
      if (!m.ok) return;
      const v = validateSave(m.save, ctx);
      expect(v.repaired).toEqual([]);
      expect(fromSave(v.save).hero).toEqual({ body, calling: 'cham-thu', outfit: 'nguoi-lang-thang' });
      expect(validateSave(v.save, ctx).repaired).toEqual([]); // chạy lại không đổi gì
    });
  }

  it('hero thiếu body hoặc body lạ: không giữ nhân vật dở dang, báo đã sửa, chạy lại không đổi gì', () => {
    for (const bad of [{ calling: 'do-dau' }, { body: 'robot', calling: 'do-dau' }, { body: 'nu' }, 'nu']) {
      const v = validateSave(saveWith(bad), ctx);
      expect(v.repaired.length, JSON.stringify(bad)).toBeGreaterThan(0);
      const h = fromSave(v.save).hero;
      expect(h === null || (['nam', 'nu'].includes(h.body) && ['do-dau', 'cham-thu'].includes(h.calling)), JSON.stringify(bad)).toBe(true);
      expect(validateSave(v.save, ctx).repaired).toEqual([]);
    }
  });
});
