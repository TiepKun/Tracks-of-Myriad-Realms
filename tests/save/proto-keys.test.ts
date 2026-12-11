import { describe, expect, it } from 'vitest';
import { speciesHpTable } from '../../src/core/data/species';
import { loadGame } from '../../src/core/save/load';
import { serialize, toSave } from '../../src/core/save/serialize';
import { BACKUP_KEY, SAVE_KEY } from '../../src/core/save/types';
import { validateSave } from '../../src/core/save/validate';
import { START_REGION_ID, createInitialState } from '../../src/core/state/initial';
import { MemoryStore } from '../helpers/memory-store';
import { PROTO_IDS } from '../helpers/proto-ids';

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

describe('validateSave: ID trùng khóa prototype', () => {
  it('bản mẫu của test là hợp lệ', () => {
    expect(validateSave(validRaw(), ctx).repaired).toEqual([]);
  });

  for (const id of PROTO_IDS) {
    describe(`ID "${id}"`, () => {
      it('pet.speciesId: bỏ pet, không ném', () => {
        const raw = validRaw();
        raw.pets[0].speciesId = id;
        const v = validateSave(raw, ctx);
        expect(v.save.pets).toEqual([]);
        expect(v.save.party).toEqual([null, null, null]);
        expect(v.repaired.some((m) => m.includes('không tồn tại'))).toBe(true);
      });

      it('regionId và checkpointId: về vùng bắt đầu', () => {
        const raw = validRaw();
        raw.regionId = id;
        raw.checkpointId = id;
        const v = validateSave(raw, ctx);
        expect(v.save.regionId).toBe(START_REGION_ID);
        expect(v.save.checkpointId).toBe(START_REGION_ID);
      });

      it('trace.speciesId: bỏ dấu vết', () => {
        const raw = validRaw();
        raw.traces[0].speciesId = id;
        expect(validateSave(raw, ctx).save.traces).toEqual([]);
      });

      it('pendingTaming.speciesId: bỏ bước thuần hóa', () => {
        const raw = validRaw();
        raw.pendingTaming.speciesId = id;
        expect(validateSave(raw, ctx).save.pendingTaming).toBeNull();
      });

      it('pendingTaming.encounterId lạ: bỏ bước thuần hóa', () => {
        const raw = validRaw();
        raw.pendingTaming.encounterId = id;
        expect(validateSave(raw, ctx).save.pendingTaming).toBeNull();
      });

      it('khóa vật phẩm trùng prototype: giữ như khóa riêng, không đổi prototype', () => {
        const json = JSON.stringify(validRaw()).replace('"inventory":{', `"inventory":{${JSON.stringify(id)}:4,`);
        const v = validateSave(JSON.parse(json), ctx);
        expect(Object.getPrototypeOf(v.save.inventory)).toBe(Object.prototype);
        expect(Object.hasOwn(v.save.inventory, id)).toBe(true);
        expect(v.save.inventory[id]).toBe(4);
        expect(v.save.inventory['hat-mua']).toBe(0);
      });

      it('loadGame: nạp được, có note, chép .bak', () => {
        const raw = validRaw();
        raw.pets[0].speciesId = id;
        raw.regionId = id;
        const text = JSON.stringify(raw);
        const store = new MemoryStore({ [SAVE_KEY]: text });
        const r = loadGame(store);
        expect(r.kind).toBe('da-nap');
        if (r.kind !== 'da-nap') return;
        expect(r.state.persistent.regionId).toBe(START_REGION_ID);
        expect(r.state.persistent.pets).toEqual([]);
        expect(r.repaired.length).toBeGreaterThan(0);
        expect(store.data.get(BACKUP_KEY)).toBe(text);
      });
    });
  }
});

describe('loadGame: validateSave ném lỗi thì coi như bản hỏng', () => {
  it('trả loi + canStartNew, chép .bak nguyên văn, không ghi khóa chính', () => {
    const text = JSON.stringify(validRaw());
    const store = new MemoryStore({ [SAVE_KEY]: text });
    const boom = new Proxy({}, {
      get() { throw new Error('nổ'); },
      has() { throw new Error('nổ'); },
      getOwnPropertyDescriptor() { throw new Error('nổ'); },
    });
    const r = loadGame(store, { species: boom });
    expect(r).toMatchObject({ kind: 'loi', canStartNew: true });
    expect(store.data.get(BACKUP_KEY)).toBe(text);
    expect(store.data.get(SAVE_KEY)).toBe(text);
    expect(store.writes.map((w) => w.key)).toEqual([BACKUP_KEY]);
  });

  it('ném lỗi mà không chép được .bak thì canStartNew = false', () => {
    const store = new MemoryStore({ [SAVE_KEY]: JSON.stringify(validRaw()) });
    store.failKey = BACKUP_KEY;
    const boom = new Proxy({}, { get() { throw new Error('nổ'); }, getOwnPropertyDescriptor() { throw new Error('nổ'); } });
    expect(loadGame(store, { species: boom })).toMatchObject({ kind: 'loi', canStartNew: false });
  });
});
