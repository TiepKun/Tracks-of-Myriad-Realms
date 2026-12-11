import { describe, expect, it } from 'vitest';
import { speciesHpTable } from '../../src/core/data/species';
import { loadGame } from '../../src/core/save/load';
import { serialize, toSave } from '../../src/core/save/serialize';
import { BACKUP_KEY, SAVE_KEY } from '../../src/core/save/types';
import { validateSave } from '../../src/core/save/validate';
import { createInitialState } from '../../src/core/state/initial';
import { MemoryStore } from '../helpers/memory-store';

const ctx = { species: speciesHpTable() };
type Loose = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function validRaw(): Loose {
  const s = createInitialState();
  const state = {
    ...s,
    persistent: {
      ...s.persistent,
      hero: { body: 'nam' as const, calling: 'do-dau' as const },
      regionId: 'loi-re',
      checkpointId: 'loi-re',
      pets: [{ uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false }],
      party: ['pet:gap-nam-o', null, null] as [string, null, null],
      flags: ['tamed:gap-nam-o', 'nhan-bo-den'],
      traces: [
        {
          id: 'san-cu-la-ban', speciesId: 'cu-la-ban', quality: 'mo' as const, clueIds: ['cu-manh-moi-1', 'cu-manh-moi-2'], inspectedIds: [],
          encounterId: 'gap-cu-la-ban', status: 'dang-theo' as const,
        },
      ],
      pendingTaming: { encounterId: 'gap-oc', speciesId: 'oc-bac-thang', wrongTries: 0 },
    },
  };
  return JSON.parse(serialize(toSave(state, 's'))) as Loose;
}

describe('trường lạ không bị bỏ lặng lẽ', () => {
  it('bản mẫu sạch', () => {
    expect(validateSave(validRaw(), ctx).repaired).toEqual([]);
  });

  const cases: Array<[string, (r: Loose) => void, string]> = [
    ['top-level', (r) => { r.extra = 1; }, 'extra'],
    ['hero', (r) => { r.hero.avatar = 'x'; }, 'avatar'],
    ['pet', (r) => { r.pets[0].nickname = 'Ô'; }, 'nickname'],
    ['trace', (r) => { r.traces[0].note = 'x'; }, 'note'],
    ['pendingTaming', (r) => { r.pendingTaming.extra = 2; }, 'extra'],
    ['quest', (r) => { r.quest.chapter = 2; }, 'chapter'],
  ];
  for (const [where, mutate, key] of cases) {
    it(`${where}: khóa lạ được note, giá trị không vào state`, () => {
      const raw = validRaw();
      mutate(raw);
      const v = validateSave(raw, ctx);
      expect(v.repaired.some((m) => m.includes(`"${key}"`))).toBe(true);
      expect(JSON.stringify(v.save)).not.toContain(`"${key}"`);
    });
  }

  it('loadGame: khóa lạ kích hoạt chép .bak', () => {
    const raw = validRaw();
    raw.pets[0].nickname = 'Ô';
    const text = JSON.stringify(raw);
    const store = new MemoryStore({ [SAVE_KEY]: text });
    const r = loadGame(store);
    expect(r.kind).toBe('da-nap');
    expect(store.data.get(BACKUP_KEY)).toBe(text);
  });
});

describe('đối chiếu chéo thuần hóa', () => {
  it('pet pet:<enc> thiếu cờ tamed:<enc> thì bù, có note', () => {
    const raw = validRaw();
    raw.flags = ['khac'];
    const v = validateSave(raw, ctx);
    expect(v.save.flags).toEqual(['khac', 'tamed:gap-nam-o', 'nhan-bo-den']);
    expect(v.repaired.some((m) => m.includes('tamed:gap-nam-o'))).toBe(true);
  });

  it('đã có cờ thì không bù, không note', () => {
    const v = validateSave(validRaw(), ctx);
    expect(v.save.flags).toEqual(['tamed:gap-nam-o', 'nhan-bo-den']);
    expect(v.repaired).toEqual([]);
  });

  it('pet mượn (loan:) không sinh cờ', () => {
    const raw = validRaw();
    raw.pets.push({ uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true });
    expect(validateSave(raw, ctx).save.flags).toEqual(['tamed:gap-nam-o', 'nhan-bo-den']);
  });

  it('pendingTaming trỏ encounter đã có cờ tamed thì bỏ', () => {
    const raw = validRaw();
    raw.flags.push('tamed:gap-oc');
    raw.pendingTaming = { encounterId: 'gap-oc', speciesId: 'oc-bac-thang', wrongTries: 0 };
    const v = validateSave(raw, ctx);
    expect(v.save.pendingTaming).toBeNull();
    expect(v.repaired.some((m) => m.includes('gap-oc'))).toBe(true);
  });

  it('pendingTaming trỏ encounter đã có pet pet:<enc> thì bỏ (và bù cờ)', () => {
    const raw = validRaw();
    raw.pendingTaming = { encounterId: 'gap-nam-o', speciesId: 'nam-o', wrongTries: 0 };
    const v = validateSave(raw, ctx);
    expect(v.save.pendingTaming).toBeNull();
    expect(v.repaired.length).toBeGreaterThan(0);
  });

  it('pendingTaming có pet nhưng cờ mất: bỏ và cờ được bù', () => {
    const raw = validRaw();
    raw.flags = ['nhan-bo-den'];
    raw.pendingTaming = { encounterId: 'gap-nam-o', speciesId: 'nam-o', wrongTries: 0 };
    const v = validateSave(raw, ctx);
    expect(v.save.pendingTaming).toBeNull();
    expect(v.save.flags).toEqual(['nhan-bo-den', 'tamed:gap-nam-o']);
  });

  it('pendingTaming trỏ encounterId lạ thì bỏ, có note', () => {
    const raw = validRaw();
    raw.pendingTaming = { encounterId: 'khong-co-diem-gap', speciesId: 'oc-bac-thang', wrongTries: 0 };
    const v = validateSave(raw, ctx);
    expect(v.save.pendingTaming).toBeNull();
    expect(v.repaired.some((m) => m.includes('khong-co-diem-gap'))).toBe(true);
  });

  it('pendingTaming hợp lệ (chưa thuần hóa) được giữ', () => {
    expect(validateSave(validRaw(), ctx).save.pendingTaming).toEqual({
      encounterId: 'gap-oc', speciesId: 'oc-bac-thang', wrongTries: 0,
    });
  });
});

describe('dấu vết trùng id', () => {
  it('chỉ giữ dấu đầu, có note', () => {
    const raw = validRaw();
    raw.traces.push({ ...raw.traces[0], clueIds: ['b'] });
    const v = validateSave(raw, ctx);
    expect(v.save.traces).toHaveLength(1);
    expect(v.save.traces[0]?.clueIds).toEqual(['cu-manh-moi-1', 'cu-manh-moi-2']);
    expect(v.repaired.some((m) => m.includes('trùng'))).toBe(true);
  });
});
