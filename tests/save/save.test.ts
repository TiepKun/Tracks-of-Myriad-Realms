import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadGame } from '../../src/core/save/load';
import { migrate, migrateWith } from '../../src/core/save/migrate';
import { fromSave, serialize, toSave } from '../../src/core/save/serialize';
import { BACKUP_KEY, LATEST_VERSION, SAVE_KEY } from '../../src/core/save/types';
import { validateSave } from '../../src/core/save/validate';
import { createInitialState } from '../../src/core/state/initial';
import type { GameState } from '../../src/core/state/types';
import { MemoryStore } from '../helpers/memory-store';
import { SPECIES } from '../fixtures/species';

const fixture = (name: string): string => readFileSync(join(__dirname, '..', 'fixtures', 'saves', name), 'utf8');
const ctx = { species: SPECIES };

function richState(): GameState {
  const s = createInitialState();
  return {
    ...s,
    persistent: {
      ...s.persistent,
      hero: { body: 'nu', calling: 'cham-thu', outfit: 'nguoi-lang-thang' },
      regionId: 'loi-re',
      inventory: { 'hat-mua': 3, 'khau-phan': 1, 've-do-vet': 2 },
      pets: [
        { uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 2, hp: 20, bond: 4, isLoan: false },
        { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true },
      ],
      party: ['pet:gap-nam-o', 'loan:bo-den-1', null],
      followerUid: 'pet:gap-nam-o',
      followerVisible: true,
      claimedRewardIds: ['rain-trail-01'],
      traces: [
        {
          id: 'san-cu-la-ban', speciesId: 'cu-la-ban', quality: 'ro', clueIds: [], inspectedIds: [],
          encounterId: 'gap-cu-la-ban', status: 'mo-diem-gap',
        },
      ],
      pendingTaming: { encounterId: 'gap-oc', speciesId: 'oc-bac-thang', wrongTries: 1 },
      flags: ['tamed:gap-nam-o', 'nhan-bo-den'],
    },
    session: { hero: { x: 5, z: 6 }, battle: null },
  };
}

describe('serialize → migrate → validate', () => {
  it('giữ nguyên phần bền, không sửa gì', () => {
    const state = richState();
    const json = serialize(toSave(state, '2026-12-11T00:00:00.000Z'));
    const m = migrate(JSON.parse(json));
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    for (const c of [{}, ctx]) {
      const v = validateSave(m.save, c);
      expect(v.repaired).toEqual([]);
      expect(fromSave(v.save)).toEqual(state.persistent);
      expect(v.save.savedAt).toBe('2026-12-11T00:00:00.000Z');
    }
  });

  it('toSave không ghi phần phiên', () => {
    const save = toSave(richState(), 'x') as unknown as Record<string, unknown>;
    expect(save.session).toBeUndefined();
    expect(save.version).toBe(LATEST_VERSION);
  });

  it('trạng thái ban đầu qua vòng đủ cũng không cần sửa', () => {
    const s = createInitialState();
    const v = validateSave(JSON.parse(serialize(toSave(s, 'now'))), ctx);
    expect(v.repaired).toEqual([]);
    expect(v.save.hero).toBeNull();
  });
});

describe('migrate', () => {
  it('không phải object hoặc thiếu version thì hỏng', () => {
    for (const raw of [null, 5, 'x', [], {}, { version: 'a' }, { version: 0 }, { version: 1.5 }]) {
      const r = migrate(raw);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.kind).toBe('hong');
    }
  });
  it('version lớn hơn thì từ chối kiểu phien-ban-moi', () => {
    const r = migrate({ version: LATEST_VERSION + 1 });
    expect(r).toMatchObject({ ok: false, kind: 'phien-ban-moi' });
  });
  it('khung chuỗi bước vN → vN+1 chạy tuần tự và đặt version', () => {
    const steps = {
      1: (r: Record<string, unknown>) => ({ ...r, nextPetSeq: 0 }),
      2: (r: Record<string, unknown>) => ({ ...r, extra: 'v3' }),
    };
    const r = migrateWith({ version: 1, a: 1 }, 3, steps);
    expect(r).toMatchObject({ ok: true, save: { version: 3, a: 1, nextPetSeq: 0, extra: 'v3' } });
  });
  it('thiếu bước giữa chừng hoặc bước ném lỗi thì hỏng', () => {
    expect(migrateWith({ version: 1 }, 2, {})).toMatchObject({ ok: false, kind: 'hong' });
    expect(migrateWith({ version: 1 }, 2, { 1: () => { throw new Error('x'); } })).toMatchObject({ ok: false, kind: 'hong' });
  });
});

describe('validateSave', () => {
  it('chịu được rác mà không ném', () => {
    for (const raw of [null, 5, 'x', [], { version: 1, pets: 'a', party: 7, traces: [null, 3], quest: 4, inventory: [] }]) {
      expect(() => validateSave(raw, ctx)).not.toThrow();
    }
  });
  it('kẹp HP theo hpByLevel khi có dữ liệu loài, chỉ ≥ 0 khi không có', () => {
    const base = richState().persistent;
    const raw = { version: 1, savedAt: 's', ...base, pets: [{ ...base.pets[0], hp: 999 }, { ...base.pets[1], hp: -4 }] };
    const withData = validateSave(raw, ctx).save.pets;
    expect(withData.map((p) => p.hp)).toEqual([36, 0]);
    const noData = validateSave(raw).save.pets;
    expect(noData.map((p) => p.hp)).toEqual([999, 0]);
  });
  it('loan pet bị đặt làm follower thì bỏ, tắt followerVisible', () => {
    const base = richState().persistent;
    const raw = { version: 1, savedAt: 's', ...base, followerUid: 'loan:bo-den-1' };
    const v = validateSave(raw);
    expect(v.save.followerUid).toBeNull();
    expect(v.save.followerVisible).toBe(false);
    expect(v.repaired.length).toBeGreaterThan(0);
  });
  it('party trùng pet hoặc trỏ pet không có thì để trống', () => {
    const base = richState().persistent;
    const raw = { version: 1, savedAt: 's', ...base, party: ['pet:gap-nam-o', 'pet:gap-nam-o', 'ma'] };
    expect(validateSave(raw).save.party).toEqual(['pet:gap-nam-o', null, null]);
  });
});

describe('loadGame với file mẫu', () => {
  it('không có khóa thì là bản lưu mới', () => {
    expect(loadGame(new MemoryStore())).toEqual({ kind: 'moi' });
  });

  it('v1-hop-le: nạp nguyên vẹn, chỉ chép bản gốc v1 sang .bak (T-147 G5)', () => {
    const store = new MemoryStore({ [SAVE_KEY]: fixture('v1-hop-le.json') });
    const r = loadGame(store, ctx);
    expect(r.kind).toBe('da-nap');
    if (r.kind !== 'da-nap') return;
    expect(r.repaired).toEqual([]);
    expect(r.state.persistent.regionId).toBe('loi-re');
    expect(r.state.persistent.inventory['hat-mua']).toBe(1);
    expect(r.state.persistent.pets).toHaveLength(2);
    expect(r.state.persistent.traces[0]?.inspectedIds).toEqual(['cu-manh-moi-1']);
    // So khớp toàn bộ với JSON gốc (trừ version, savedAt), không chỉ vài trường.
    const { version: _v, savedAt: _s, ...expected } = JSON.parse(fixture('v1-hop-le.json')) as Record<string, unknown>;
    // T-125: bản lưu cũ chưa có `hero.outfit`; nạp xong có bộ khởi đầu, không báo sửa (xem t125-outfit.test.ts).
    // T-136: v1 → v2 thêm `dungeons: {}`, cũng không báo sửa (xem t136-dungeons.test.ts).
    expect(r.state.persistent).toEqual({ ...expected, hero: { ...(expected.hero as object), outfit: 'nguoi-lang-thang' }, dungeons: {} });
    expect(r.state.session.hero).toBeNull();
    expect(store.writes).toEqual([{ key: BACKUP_KEY, json: fixture('v1-hop-le.json'), ok: true }]);
    expect(store.data.get(SAVE_KEY)).toBe(fixture('v1-hop-le.json'));
  });

  it('v1-truoc-t040 (T-056): bù cờ nhan-bo-den một lần, lần validate sau không còn sửa', () => {
    const raw = JSON.parse(fixture('v1-truoc-t040.json')) as { flags: string[] };
    expect(raw.flags).toEqual(['tamed:gap-nam-o']); // đúng bản gốc trước T-040
    const first = validateSave(raw, ctx);
    expect(first.save.flags).toContain('nhan-bo-den');
    expect(first.repaired.some((m) => m.includes('nhan-bo-den'))).toBe(true);
    expect(first.save.pets.map((p) => p.uid)).toEqual(['pet:gap-nam-o', 'loan:bo-den-1']); // đã có pet mượn: không thêm
    const second = validateSave(first.save, ctx);
    expect(second.repaired).toEqual([]);
    expect(second.save).toEqual(first.save);
  });

  it('v1-thieu-truong: điền mặc định, liệt kê sửa, chép .bak nguyên văn', () => {
    const raw = fixture('v1-thieu-truong.json');
    const store = new MemoryStore({ [SAVE_KEY]: raw });
    const r = loadGame(store, ctx);
    expect(r.kind).toBe('da-nap');
    if (r.kind !== 'da-nap') return;
    const p = r.state.persistent;
    expect(p.hero).toEqual({ body: 'nam', calling: 'do-dau', outfit: 'nguoi-lang-thang' });
    expect(p.regionId).toBe('loi-re');
    expect(p.claimedRewardIds).toEqual(['rain-trail-01']);
    expect(p.inventory).toEqual({ 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': 0 });
    expect(p.checkpointId).toBe('tram-giao-gioi');
    expect(p.followerVisible).toBe(false);
    expect(p.flags).toEqual(['nhan-bo-den']); // T-040: save cũ ở Lối Rễ được bù cờ và Bọ Đèn mượn
    expect(p.pets.map((x) => x.uid)).toEqual(['loan:bo-den-1']);
    expect(p.pendingTaming).toBeNull();
    for (const k of ['savedAt', 'inventory', 'checkpointId', 'followerUid', 'followerVisible', 'quest', 'traces', 'pendingTaming', 'flags']) {
      expect(r.repaired.some((m) => m.includes(`"${k}"`))).toBe(true);
    }
    expect(store.data.get(BACKUP_KEY)).toBe(raw);
    expect(store.data.get(SAVE_KEY)).toBe(raw);
  });

  it('v1-hp-am-va-pet-la: sửa HP, bỏ pet lạ, vùng lạ, follower mượn, item âm', () => {
    const raw = fixture('v1-hp-am-va-pet-la.json');
    const store = new MemoryStore({ [SAVE_KEY]: raw });
    const r = loadGame(store, ctx);
    expect(r.kind).toBe('da-nap');
    if (r.kind !== 'da-nap') return;
    const p = r.state.persistent;
    expect(p.regionId).toBe('tram-giao-gioi');
    expect(p.pets.map((x) => [x.uid, x.hp])).toEqual([['pet:a', 0], ['pet:b', 36], ['loan:bo-den-1', 32]]);
    expect(p.party).toEqual(['pet:a', null, null]);
    expect(p.followerUid).toBeNull();
    expect(p.followerVisible).toBe(false);
    expect(p.inventory['hat-mua']).toBe(0);
    expect(p.inventory['khau-phan']).toBe(2);
    expect(p.claimedRewardIds).toEqual(['rain-trail-01']);
    expect(r.repaired.some((m) => m.includes('vung-khong-co'))).toBe(true);
    expect(r.repaired.some((m) => m.includes('loai-khong-ton-tai'))).toBe(true);
    expect(r.repaired.some((m) => m.includes('mượn'))).toBe(true);
    expect(store.data.get(BACKUP_KEY)).toBe(raw);
  });

  it('.bak được ghi TRƯỚC khi trả về và không đụng khóa chính', () => {
    const store = new MemoryStore({ [SAVE_KEY]: fixture('v1-hp-am-va-pet-la.json') });
    loadGame(store, ctx);
    expect(store.writes.map((w) => w.key)).toEqual([BACKUP_KEY]);
  });

  it('hong.txt: lỗi, canStartNew, bản thô sang .bak', () => {
    const raw = fixture('hong.txt');
    const store = new MemoryStore({ [SAVE_KEY]: raw });
    const r = loadGame(store);
    expect(r).toMatchObject({ kind: 'loi', canStartNew: true });
    expect(store.data.get(BACKUP_KEY)).toBe(raw);
    expect(store.data.get(SAVE_KEY)).toBe(raw);
  });

  it('JSON hợp lệ nhưng không phải object cũng coi là hỏng', () => {
    const store = new MemoryStore({ [SAVE_KEY]: '[1,2]' });
    expect(loadGame(store)).toMatchObject({ kind: 'loi', canStartNew: true });
    expect(store.data.get(BACKUP_KEY)).toBe('[1,2]');
  });

  it('v99.json: từ chối, không ghi gì, không cho bắt đầu mới', () => {
    const raw = fixture('v99.json');
    const store = new MemoryStore({ [SAVE_KEY]: raw });
    const r = loadGame(store);
    expect(r).toMatchObject({ kind: 'loi', canStartNew: false });
    expect(store.writes).toEqual([]);
    expect(store.data.get(SAVE_KEY)).toBe(raw);
    expect(store.data.has(BACKUP_KEY)).toBe(false);
  });

  it('cần sửa mà chép .bak lỗi thì không nạp, không cho bắt đầu mới', () => {
    const store = new MemoryStore({ [SAVE_KEY]: fixture('v1-thieu-truong.json') });
    store.failKey = BACKUP_KEY;
    expect(loadGame(store)).toMatchObject({ kind: 'loi', canStartNew: false });
  });

  it('đọc bộ nhớ ném lỗi thì không coi là bản lưu mới', () => {
    const store = new MemoryStore();
    store.readError = new Error('bị chặn');
    expect(loadGame(store)).toMatchObject({ kind: 'loi', canStartNew: false });
  });
});
