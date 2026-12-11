import { describe, expect, it } from 'vitest';
import { HUNTS } from '../../src/core/data/traces';
import { speciesHpTable } from '../../src/core/data/species';
import { defaultValidateContext } from '../../src/core/save/load';
import { toSave } from '../../src/core/save/serialize';
import { validateSave } from '../../src/core/save/validate';
import type { TraceState } from '../../src/core/state/types';
import { CLUE_1, CLUE_2, atStation } from '../helpers/t078';

// T-096: validate đối chiếu dấu vết với HUNTS (ba ca kẹt: id lạ, manh mối đã đổi tên, clueIds rỗng ở dấu mờ).

const AT = '2026-12-12T00:00:00.000Z';
const ctx = { species: speciesHpTable() };

const run = (over: Partial<TraceState>, extra: { flags?: string[] } = {}, c = ctx) => {
  const s = atStation(0);
  const t: TraceState = {
    id: 'san-cu-la-ban', speciesId: 'cu-la-ban', quality: 'mo', clueIds: [CLUE_1, CLUE_2], inspectedIds: [],
    encounterId: 'gap-cu-la-ban', status: 'dang-theo', ...over,
  };
  const save = toSave({ ...s, persistent: { ...s.persistent, traces: [t], flags: [...s.persistent.flags, ...(extra.flags ?? [])] } }, AT);
  return validateSave(JSON.parse(JSON.stringify(save)), c);
};
/** Chạy lần hai trên kết quả: không đổi và không ghi chú gì. */
const idempotent = (r: ReturnType<typeof run>, c = ctx) => {
  const r2 = validateSave(JSON.parse(JSON.stringify(r.save)), c);
  expect(r2.repaired).toEqual([]);
  expect(r2.save).toEqual(r.save);
};

describe('T-096 validate dấu vết đối chiếu HUNTS', () => {
  it('bản lưu hợp lệ: không đổi, repaired rỗng (mờ chưa xem, mờ xem một nửa, mờ xem đủ, rõ)', () => {
    for (const over of [
      {},
      { inspectedIds: [CLUE_1] },
      { inspectedIds: [CLUE_1, CLUE_2], status: 'mo-diem-gap' as const },
      { quality: 'ro' as const, clueIds: [], status: 'mo-diem-gap' as const },
    ]) {
      const r = run(over);
      expect(r.repaired, JSON.stringify(over)).toEqual([]);
      expect(r.save.traces[0]).toMatchObject(over);
    }
  });

  it('(a) id không thuộc hunts: bỏ dấu vết, ghi repaired, hết kẹt luật khóa', () => {
    const r = run({ id: 'san-cu-cu', quality: 'ro', clueIds: [], status: 'mo-diem-gap' });
    expect(r.save.traces).toEqual([]);
    expect(r.repaired.some((m) => m.includes('san-cu-cu'))).toBe(true);
    idempotent(r);
    // Sau khi bỏ, không còn dấu vết đang theo nên quay lại được (nextHunt tìm theo hunt.id).
    expect(r.save.traces.some((t) => t.status !== 'xong')).toBe(false);
  });

  it('(a2) encounterId khác điểm gặp của cuộc săn: bỏ', () => {
    const r = run({ encounterId: 'gap-nam-o', speciesId: 'nam-o' });
    expect(r.save.traces).toEqual([]);
    expect(r.repaired.length).toBeGreaterThan(0);
    idempotent(r);
  });

  it('(b) dấu mờ có manh mối đã đổi tên: đặt lại theo hunt.clues, lọc inspectedIds, tính lại trạng thái', () => {
    const r = run({ clueIds: ['manh-moi-cu-a', CLUE_2], inspectedIds: ['manh-moi-cu-a'], status: 'mo-diem-gap' });
    const t = r.save.traces[0]!;
    expect(t.clueIds).toEqual([CLUE_1, CLUE_2]);
    expect(t.inspectedIds).toEqual([]);
    expect(t.status).toBe('dang-theo');
    expect(r.repaired.length).toBeGreaterThan(0);
    idempotent(r);
  });

  it('(b2) manh mối cũ lẫn manh mối thật đã xem: giữ phần thật, bỏ phần cũ', () => {
    const r = run({ clueIds: ['manh-moi-cu-a', 'cu-manh-moi-2'], inspectedIds: ['manh-moi-cu-a', CLUE_2], status: 'dang-theo' });
    const t = r.save.traces[0]!;
    expect(t.clueIds).toEqual([CLUE_1, CLUE_2]);
    expect(t.inspectedIds).toEqual([CLUE_2]);
    expect(t.status).toBe('dang-theo');
    idempotent(r);
  });

  it('(c) dấu mờ có clueIds rỗng bị nâng thẳng mo-diem-gap: đặt lại manh mối và hạ về dang-theo', () => {
    const r = run({ clueIds: [], inspectedIds: [], status: 'mo-diem-gap' });
    const t = r.save.traces[0]!;
    expect(t.clueIds).toEqual([CLUE_1, CLUE_2]);
    expect(t.status).toBe('dang-theo');
    expect(r.repaired.length).toBeGreaterThan(0);
    idempotent(r);
  });

  it('dấu mờ xem đủ manh mối thật nhưng ghi dang-theo: lên mo-diem-gap', () => {
    const r = run({ inspectedIds: [CLUE_1, CLUE_2], status: 'dang-theo' });
    expect(r.save.traces[0]!.status).toBe('mo-diem-gap');
    idempotent(r);
  });

  it('dấu rõ có clueIds thừa: đặt về rỗng, vẫn mo-diem-gap', () => {
    const r = run({ quality: 'ro', clueIds: ['x'], inspectedIds: ['x'], status: 'mo-diem-gap' });
    const t = r.save.traces[0]!;
    expect(t).toMatchObject({ clueIds: [], inspectedIds: [], status: 'mo-diem-gap' });
    idempotent(r);
  });

  it('đã thuần hóa: vẫn xong sau khi đặt lại manh mối', () => {
    const r = run({ clueIds: [], status: 'dang-theo' }, { flags: ['tamed:gap-cu-la-ban'] });
    expect(r.save.traces[0]).toMatchObject({ clueIds: [CLUE_1, CLUE_2], status: 'xong' });
    idempotent(r);
  });

  it('ctx.hunts tiêm vào được: cuộc săn khác, manh mối khác', () => {
    const hunts = { 'san-cu-la-ban': { ...HUNTS['san-cu-la-ban']!, clues: [{ id: 'moi', anchorId: 'moi' }] } };
    const c = { ...ctx, hunts };
    const r = run({ inspectedIds: [CLUE_1] }, {}, c);
    expect(r.save.traces[0]).toMatchObject({ clueIds: ['moi'], inspectedIds: [], status: 'dang-theo' });
    idempotent(r, c);
  });

  it('chạy hai lần cho cùng kết quả trên bản lưu hỏng nhiều chỗ', () => {
    const r = run({ clueIds: ['cu', 'cu'], inspectedIds: ['cu', CLUE_1, 'la'], status: 'xong' });
    idempotent(r);
  });

  it('ngữ cảnh mặc định của loadGame có hunts thật', () => {
    expect(defaultValidateContext().hunts).toBe(HUNTS);
  });
});
