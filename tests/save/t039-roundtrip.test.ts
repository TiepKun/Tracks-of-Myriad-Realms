import { describe, expect, it } from 'vitest';
import { speciesHpTable } from '../../src/core/data/species';
import { loadGame } from '../../src/core/save/load';
import { migrate } from '../../src/core/save/migrate';
import { fromSave, serialize, toSave } from '../../src/core/save/serialize';
import { SAVE_KEY } from '../../src/core/save/types';
import { validateSave } from '../../src/core/save/validate';
import type { GameState } from '../../src/core/state/types';
import { TEST_DATA } from '../fixtures/encounters';
import { MemoryStore } from '../helpers/memory-store';
import { loan, ok, playOut, start, stateWith as stateWithRaw } from '../helpers/t039';

// T-039: bản lưu giữ được pendingTaming, pets, party, flags tamed:* và không ghi trận.
const ctx = { species: speciesHpTable() };
type Loose = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function roundTrip(state: GameState) {
  const json = serialize(toSave(state, '2026-12-11T00:00:00.000Z'));
  const m = migrate(JSON.parse(json));
  if (!m.ok) throw new Error(m.reason);
  const v = validateSave(m.save, ctx);
  return { json, v };
}

const stateWith = (pets: Parameters<typeof stateWithRaw>[0]) => stateWithRaw(pets, { flags: ['nhan-bo-den'] });
const won = (): GameState => playOut(start(stateWith([loan()]), 'gap-nam-o')).state;

describe('T-039 round-trip bản lưu', () => {
  it('sau thắng: pendingTaming, HP pet được giữ, không có sửa nào', () => {
    const s = won();
    expect(s.persistent.pendingTaming).not.toBeNull();
    const { v } = roundTrip(s);
    expect(v.repaired).toEqual([]);
    expect(fromSave(v.save)).toEqual(s.persistent);
  });

  it('sau sai một lần: wrongTries được giữ', () => {
    const wrong = ok(won(), { kind: 'ChooseTamingAction', actionId: 'vo-tay-goi' }).state;
    const { v } = roundTrip(wrong);
    expect(v.repaired).toEqual([]);
    expect(v.save.pendingTaming?.wrongTries).toBe(1);
  });

  it('sau thuần hóa: pets, party, cờ tamed, không còn pendingTaming', () => {
    const s = ok(won(), { kind: 'ChooseTamingAction', actionId: 'che-bang-la' }).state;
    const { v } = roundTrip(s);
    expect(v.repaired).toEqual([]);
    expect(fromSave(v.save)).toEqual(s.persistent);
    expect(v.save.pets.map((p) => p.uid)).toEqual(['loan:bo-den-1', 'pet:gap-nam-o']);
    expect(v.save.party).toEqual(['loan:bo-den-1', 'pet:gap-nam-o', null]);
    expect(v.save.flags).toContain('tamed:gap-nam-o');
    expect(v.save.pendingTaming).toBeNull();
  });

  it('bản lưu không chứa trận; tải lại giữa trận đứng ở điểm gặp với HP đã lưu', () => {
    const before = stateWith([loan(1, { hp: 25 })]);
    let s = start(before, 'gap-nam-o');
    // Đánh một vòng giữa trận: persist false, nên không có gì để ghi.
    s = ok(s, { kind: 'SubmitRound', plan: { round: 1, commands: { 'loan:bo-den-1': { kind: 'danh-thuong' } } } }).state;
    expect(s.session.battle).not.toBeNull();
    const json = serialize(toSave(s, 'x'));
    expect(json).not.toContain('battle');
    expect(json).not.toContain('fighters');

    // Bản lưu cuối cùng thật sự trên đĩa là bản trước trận.
    const store = new MemoryStore({ [SAVE_KEY]: serialize(toSave(before, 'x')) });
    const loaded = loadGame(store);
    expect(loaded.kind).toBe('da-nap');
    if (loaded.kind !== 'da-nap') return;
    expect(loaded.state.session.battle).toBeNull();
    expect(loaded.state.persistent.regionId).toBe('loi-re');
    expect(loaded.state.persistent.pets[0]!.hp).toBe(25);
    expect(loaded.state.persistent.pendingTaming).toBeNull();
  });

  it('tải lại sau thắng (loadGame): pendingTaming mở lại, tamingView dùng được', async () => {
    const { tamingView } = await import('../../src/core/state/taming-view');
    const store = new MemoryStore({ [SAVE_KEY]: serialize(toSave(won(), 'x')) });
    const loaded = loadGame(store);
    if (loaded.kind !== 'da-nap') throw new Error('không nạp được');
    expect(loaded.repaired).toEqual([]);
    expect(loaded.state.persistent.pendingTaming?.encounterId).toBe('gap-nam-o');
    expect(tamingView(loaded.state)?.actions).toHaveLength(3);
    expect(loaded.state.session.battle).toBeNull();
  });
});

describe('T-039 validate bỏ pendingTaming hỏng', () => {
  const raw = (): Loose => JSON.parse(roundTrip(won()).json) as Loose;
  const withPending = (
    p: unknown, patch: (r: Loose) => void = () => {}, extra: Partial<Parameters<typeof validateSave>[1]> = {},
  ): ReturnType<typeof validateSave> => {
    const r = raw();
    r.pendingTaming = p;
    patch(r);
    return validateSave(r, { ...ctx, ...extra });
  };

  it('bản mẫu sạch', () => {
    expect(validateSave(raw(), ctx).repaired).toEqual([]);
  });
  it('trỏ điểm gặp không tồn tại → bỏ, có ghi', () => {
    const v = withPending({ encounterId: 'khong-co', speciesId: 'nam-o', wrongTries: 0 });
    expect(v.save.pendingTaming).toBeNull();
    expect(v.repaired.some((m) => m.includes('khong-co'))).toBe(true);
  });
  it('trỏ khóa prototype → bỏ', () => {
    const v = withPending({ encounterId: 'constructor', speciesId: 'nam-o', wrongTries: 0 });
    expect(v.save.pendingTaming).toBeNull();
  });
  it('điểm gặp đã tamed → bỏ', () => {
    const v = withPending({ encounterId: 'gap-nam-o', speciesId: 'nam-o', wrongTries: 0 }, (r) => r.flags.push('tamed:gap-nam-o'));
    expect(v.save.pendingTaming).toBeNull();
    expect(v.repaired.some((m) => m.includes('đã thuần hóa'))).toBe(true);
  });
  it('điểm gặp không thuần hóa được → bỏ', () => {
    const v = withPending(
      { encounterId: 'cu-la-ban-thu', speciesId: 'cu-la-ban', wrongTries: 0 }, undefined, { encounters: TEST_DATA.encounters },
    );
    expect(v.save.pendingTaming).toBeNull();
    expect(v.repaired.some((m) => m.includes('không thuần hóa được'))).toBe(true);
  });
  it('loài lệch điểm gặp → sửa về loài của điểm gặp', () => {
    const v = withPending({ encounterId: 'gap-nam-o', speciesId: 'cu-la-ban', wrongTries: 1 });
    expect(v.save.pendingTaming).toEqual({ encounterId: 'gap-nam-o', speciesId: 'nam-o', wrongTries: 1 });
    expect(v.repaired.length).toBeGreaterThan(0);
  });
  it('loài không tồn tại, hoặc sai kiểu → bỏ', () => {
    expect(withPending({ encounterId: 'gap-nam-o', speciesId: 'khong-co', wrongTries: 0 }).save.pendingTaming).toBeNull();
    expect(withPending({ encounterId: 5, speciesId: 'nam-o' }).save.pendingTaming).toBeNull();
  });
});
