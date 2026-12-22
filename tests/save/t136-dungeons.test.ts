import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DUNGEONS, DUNGEON_HANG_RE_GAI, ROOM_HRG_CUA_RE, ROOM_HRG_HANH_LANG, ROOM_HRG_LONG_RE, ROOM_HRG_LOI_GAI,
  ROOM_HRG_THEM_RE, type DungeonDef,
} from '../../src/core/data/dungeons';
import { FLAG_NHAN_DUOC_CUU, KNOWN_FLAGS } from '../../src/core/data/flags';
import { GAME_DATA } from '../../src/core/data/game-data';
import { validateData, validateDungeons } from '../../src/core/data/validate-data';
import { loadGame } from '../../src/core/save/load';
import { MIGRATION_STEPS, migrate, migrateWith } from '../../src/core/save/migrate';
import { fromSave, serialize, toSave } from '../../src/core/save/serialize';
import { BACKUP_KEY, LATEST_VERSION, SAVE_KEY } from '../../src/core/save/types';
import { validateSave } from '../../src/core/save/validate';
import { createInitialState } from '../../src/core/state/initial';
import type { DungeonProgress } from '../../src/core/state/types';
import { SPECIES } from '../fixtures/species';
import { MemoryStore } from '../helpers/memory-store';

// T-136: bản lưu V2 (M6 §6). `dungeons`, bước di trú v1 → v2, validate theo dữ liệu hang.

const AT = '2026-12-13T00:00:00.000Z';
const ctx = { species: SPECIES };
const HANG = DUNGEON_HANG_RE_GAI;
const fixtureDir = join(__dirname, '..', 'fixtures', 'saves');
const fixture = (name: string): string => readFileSync(join(fixtureDir, name), 'utf8');

const progress = (over: Partial<DungeonProgress> = {}): DungeonProgress => ({
  clearedRooms: [], activeBrazier: null, litBraziers: [], bossDefeated: false, ...over,
});

/** Bản lưu V2 thô (JSON) từ trạng thái khởi tạo, với `dungeons` tùy ý (kể cả dữ liệu xấu). */
const rawWith = (dungeons: unknown): Record<string, unknown> => {
  const save = toSave(createInitialState(), AT) as unknown as Record<string, unknown>;
  return JSON.parse(JSON.stringify({ ...save, dungeons }));
};
const validate = (dungeons: unknown, c = ctx) => validateSave(rawWith(dungeons), c);
/** Chạy lần hai trên kết quả: không đổi gì, không báo gì. */
const idempotent = (r: ReturnType<typeof validate>, c = ctx) => {
  const r2 = validateSave(JSON.parse(JSON.stringify(r.save)), c);
  expect(r2.repaired).toEqual([]);
  expect(r2.save).toEqual(r.save);
};

describe('T-136 hằng số và dữ liệu hang', () => {
  it('LATEST_VERSION = 2, toSave ghi version 2', () => {
    expect(LATEST_VERSION).toBe(2);
    expect(toSave(createInitialState(), AT).version).toBe(2);
  });
  it('game mới có dungeons rỗng', () => {
    expect(createInitialState().persistent.dungeons).toEqual({});
  });
  it('KNOWN_FLAGS có nhan-duoc-cuu', () => {
    expect(FLAG_NHAN_DUOC_CUU).toBe('nhan-duoc-cuu');
    expect(KNOWN_FLAGS).toContain('nhan-duoc-cuu');
  });
  it('dữ liệu: 5 phòng, Đài ở phòng 2 và 4, boss ở phòng 5, validateData qua', () => {
    const d = DUNGEONS[HANG]!;
    expect(d.rooms.map((r) => r.id)).toEqual([
      ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_HANH_LANG, ROOM_HRG_THEM_RE, ROOM_HRG_LONG_RE,
    ]);
    expect(d.rooms.filter((r) => r.brazier).map((r) => r.id)).toEqual([ROOM_HRG_LOI_GAI, ROOM_HRG_THEM_RE]);
    expect(d.bossRoomId).toBe(ROOM_HRG_LONG_RE);
    expect(GAME_DATA.dungeons).toBe(DUNGEONS);
    expect(validateData()).toEqual([]);
  });
  it('validateDungeons bắt id lệch, phòng trùng, boss không có trong phòng', () => {
    const bad: Record<string, DungeonDef> = {
      a: { id: 'b', name: 'x', rooms: [{ id: 'r', name: 'r', brazier: false }, { id: 'r', name: 'r2', brazier: false }], bossRoomId: 'z' },
      c: { id: 'c', name: 'x', rooms: [], bossRoomId: 'z' },
    };
    const e = validateDungeons(bad).join('\n');
    expect(e).toContain('id lệch');
    expect(e).toContain('trùng');
    expect(e).toContain('bossRoomId');
    expect(e).toContain('ít nhất một phòng');
  });
});

describe('T-136 di trú v1 → v2', () => {
  it('MIGRATION_STEPS[1] thêm dungeons rỗng và migrateWith đặt version 2', () => {
    expect(typeof MIGRATION_STEPS[1]).toBe('function');
    const r = migrate({ version: 1, savedAt: 's', regionId: 'loi-re' });
    expect(r).toMatchObject({ ok: true, save: { version: 2, regionId: 'loi-re', dungeons: {} } });
  });

  it('mọi file mẫu v1 hợp lệ (trừ v99, hỏng) di trú ra v2 có dungeons: {}', () => {
    const v1 = readdirSync(fixtureDir).filter((f) => /^v1-.*\.json$/.test(f));
    expect(v1.length).toBeGreaterThan(0);
    for (const f of v1) {
      const r = migrate(JSON.parse(fixture(f)));
      expect(r.ok, f).toBe(true);
      if (r.ok) expect(r.save).toMatchObject({ version: 2, dungeons: {} });
    }
  });

  it('v1-hop-le tải vào thành V2 hợp lệ, không báo sửa; bản gốc v1 chép sang .bak (T-147 G5), khóa chính không đụng', () => {
    const store = new MemoryStore({ [SAVE_KEY]: fixture('v1-hop-le.json') });
    const r = loadGame(store, ctx);
    expect(r.kind).toBe('da-nap');
    if (r.kind !== 'da-nap') return;
    expect(r.repaired).toEqual([]);
    expect(r.state.persistent.dungeons).toEqual({});
    expect(store.writes).toEqual([{ key: BACKUP_KEY, json: fixture('v1-hop-le.json'), ok: true }]);
    expect(store.data.get(BACKUP_KEY)).toBe(fixture('v1-hop-le.json'));
    expect(store.data.get(SAVE_KEY)).toBe(fixture('v1-hop-le.json')); // khóa chính không bị đụng
  });

  it('bản v1 có sẵn khóa dungeons lạ: bước di trú đặt lại rỗng (v1 không có trường này)', () => {
    const r = migrate({ version: 1, dungeons: { [HANG]: progress({ bossDefeated: true }) } });
    expect(r).toMatchObject({ ok: true, save: { dungeons: {} } });
  });

  it('build cũ (latest = 1) gặp bản v2: từ chối kiểu phien-ban-moi, không đụng bản lưu', () => {
    const v2 = JSON.parse(serialize(toSave(createInitialState(), AT)));
    const r = migrateWith(v2, 1, {});
    expect(r).toMatchObject({ ok: false, kind: 'phien-ban-moi' });
    if (!r.ok) expect(r.reason).toContain('2');
  });
});

describe('T-136 validate dungeons', () => {
  const full = progress({
    clearedRooms: [ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI],
    litBraziers: [ROOM_HRG_LOI_GAI],
    activeBrazier: ROOM_HRG_LOI_GAI,
  });

  it('hợp lệ: giữ nguyên, repaired rỗng, idempotent', () => {
    for (const d of [
      {},
      { [HANG]: progress() },
      { [HANG]: full },
      { [HANG]: progress({ clearedRooms: DUNGEONS[HANG]!.rooms.map((r) => r.id), litBraziers: [ROOM_HRG_LOI_GAI, ROOM_HRG_THEM_RE], activeBrazier: ROOM_HRG_THEM_RE, bossDefeated: true }) },
    ]) {
      const r = validate(d);
      expect(r.repaired, JSON.stringify(d)).toEqual([]);
      expect(r.save.dungeons).toEqual(d);
      idempotent(r);
    }
  });

  it('dungeon id lạ bị bỏ, hang thật giữ nguyên', () => {
    const r = validate({ 'hang-la': full, [HANG]: full });
    expect(Object.keys(r.save.dungeons)).toEqual([HANG]);
    expect(r.repaired.some((m) => m.includes('hang-la'))).toBe(true);
    idempotent(r);
  });

  it('khóa trùng prototype (__proto__, constructor, toString) bị bỏ, không làm hỏng', () => {
    const raw = rawWith({});
    raw.dungeons = JSON.parse(`{"__proto__": ${JSON.stringify(full)}, "constructor": {}, "toString": {}, "${HANG}": ${JSON.stringify(full)}}`);
    const r = validateSave(raw, ctx);
    expect(Object.keys(r.save.dungeons)).toEqual([HANG]);
    expect(Object.getPrototypeOf(r.save.dungeons)).toBe(Object.prototype);
    expect(r.repaired.length).toBe(3);
    idempotent(r);
  });

  it('phòng không có trong dữ liệu bị lọc khỏi clearedRooms', () => {
    const r = validate({ [HANG]: { ...progress(), clearedRooms: [ROOM_HRG_CUA_RE, 'phong-la', 7] } });
    expect(r.save.dungeons[HANG]?.clearedRooms).toEqual([ROOM_HRG_CUA_RE]);
    expect(r.repaired.some((m) => m.includes('phong-la'))).toBe(true);
    idempotent(r);
  });

  it('Đài không có trong dữ liệu, hoặc phòng không có Đài, bị lọc khỏi litBraziers; activeBrazier theo đó về null', () => {
    const r = validate({
      [HANG]: progress({ litBraziers: [ROOM_HRG_LOI_GAI, 'dai-la', ROOM_HRG_CUA_RE], activeBrazier: ROOM_HRG_CUA_RE }),
    });
    expect(r.save.dungeons[HANG]?.litBraziers).toEqual([ROOM_HRG_LOI_GAI]);
    expect(r.save.dungeons[HANG]?.activeBrazier).toBeNull();
    idempotent(r);
  });

  it('activeBrazier là Đài thật nhưng chưa thắp, hoặc id lạ: về null (không tự thắp)', () => {
    for (const active of [ROOM_HRG_THEM_RE, 'dai-la']) {
      const r = validate({ [HANG]: progress({ litBraziers: [ROOM_HRG_LOI_GAI], activeBrazier: active }) });
      expect(r.save.dungeons[HANG]).toMatchObject({ litBraziers: [ROOM_HRG_LOI_GAI], activeBrazier: null });
      expect(r.repaired.some((m) => m.includes('activeBrazier'))).toBe(true);
      idempotent(r);
    }
  });

  it('bossDefeated mà thiếu phòng 5: thêm phòng 5 vào clearedRooms', () => {
    const r = validate({ [HANG]: progress({ clearedRooms: [ROOM_HRG_CUA_RE], bossDefeated: true }) });
    expect(r.save.dungeons[HANG]).toMatchObject({ clearedRooms: [ROOM_HRG_CUA_RE, ROOM_HRG_LONG_RE], bossDefeated: true });
    expect(r.repaired.some((m) => m.includes(ROOM_HRG_LONG_RE))).toBe(true);
    idempotent(r);
  });

  // T-154: phòng boss đã xong mà bossDefeated=false là trạng thái kẹt (trận boss bị chặn vì phòng đã xong, clearRoom
  // thoát sớm nên bossDefeated không bao giờ thành true). Sửa thành bossDefeated=true và báo.
  it('bossDefeated đã có phòng 5: không báo gì; bossDefeated false mà có phòng 5: sửa thành true, báo, idempotent', () => {
    expect(validate({ [HANG]: progress({ clearedRooms: [ROOM_HRG_LONG_RE], bossDefeated: true }) }).repaired).toEqual([]);
    const r = validate({ [HANG]: progress({ clearedRooms: [ROOM_HRG_CUA_RE, ROOM_HRG_LONG_RE], bossDefeated: false }) });
    expect(r.save.dungeons[HANG]).toMatchObject({ clearedRooms: [ROOM_HRG_CUA_RE, ROOM_HRG_LONG_RE], bossDefeated: true });
    expect(r.repaired).toHaveLength(1);
    expect(r.repaired[0]).toContain(ROOM_HRG_LONG_RE);
    expect(r.repaired[0]).toContain('bossDefeated');
    idempotent(r);
  });

  it('validateSave ghi version = LATEST_VERSION', () => {
    expect(validate({}).save.version).toBe(LATEST_VERSION);
  });

  it('phần tử trùng bị loại, giữ thứ tự xuất hiện đầu', () => {
    const r = validate({
      [HANG]: progress({
        clearedRooms: [ROOM_HRG_LOI_GAI, ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI],
        litBraziers: [ROOM_HRG_THEM_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_THEM_RE],
      }),
    });
    expect(r.save.dungeons[HANG]).toMatchObject({
      clearedRooms: [ROOM_HRG_LOI_GAI, ROOM_HRG_CUA_RE], litBraziers: [ROOM_HRG_THEM_RE, ROOM_HRG_LOI_GAI],
    });
    expect(r.repaired.length).toBe(2);
    idempotent(r);
  });

  it('sai kiểu và thiếu trường: không ném, chuẩn hóa về mặc định, idempotent', () => {
    for (const d of [
      'x', 5, null, [], { [HANG]: null }, { [HANG]: 'x' }, { [HANG]: [] }, { [HANG]: {} },
      { [HANG]: { clearedRooms: 'a', litBraziers: {}, activeBrazier: 7, bossDefeated: 'yes', thua: 1 } },
    ]) {
      const r = validate(d);
      for (const p of Object.values(r.save.dungeons)) {
        expect(p).toEqual(progress());
        expect(typeof p.bossDefeated).toBe('boolean');
      }
      expect(r.repaired.length, JSON.stringify(d)).toBeGreaterThan(0);
      idempotent(r);
    }
  });

  it('trường lạ trong tiến trình hang được báo (để kích hoạt .bak) và bỏ', () => {
    const r = validate({ [HANG]: { ...full, thua: 1 } });
    expect(r.repaired.some((m) => m.includes('thua'))).toBe(true);
    expect(r.save.dungeons[HANG]).toEqual(full);
    idempotent(r);
  });

  it('thiếu hẳn "dungeons" trong bản V2: báo, dùng rỗng', () => {
    const raw = rawWith({});
    delete raw.dungeons;
    const r = validateSave(raw, ctx);
    expect(r.save.dungeons).toEqual({});
    expect(r.repaired.some((m) => m.includes('dungeons'))).toBe(true);
    idempotent(r as ReturnType<typeof validate>);
  });

  it('tiêm dữ liệu hang qua ValidateContext (hang giả, mặc định không có hang đó)', () => {
    const fake: Record<string, DungeonDef> = {
      'hang-thu': {
        id: 'hang-thu', name: 'Hang thử', bossRoomId: 'b',
        rooms: [{ id: 'a', name: 'a', brazier: true }, { id: 'b', name: 'b', brazier: false }],
      },
    };
    const c = { ...ctx, dungeons: fake };
    const d = { 'hang-thu': progress({ clearedRooms: ['a'], litBraziers: ['a'], activeBrazier: 'a', bossDefeated: true }) };
    const r = validate(d, c);
    expect(r.save.dungeons['hang-thu']?.clearedRooms).toEqual(['a', 'b']);
    idempotent(r, c);
    // Với dữ liệu thật thì hang giả bị bỏ.
    expect(validate(d).save.dungeons).toEqual({});
  });
});

describe('T-136 round-trip và nạp V2', () => {
  const richDungeons = {
    [HANG]: progress({
      clearedRooms: [ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_HANH_LANG],
      litBraziers: [ROOM_HRG_LOI_GAI],
      activeBrazier: ROOM_HRG_LOI_GAI,
    }),
  };

  it('serialize → migrate → validate giữ nguyên dungeons, không sửa gì; fromSave khớp', () => {
    const s = createInitialState();
    const state = { ...s, persistent: { ...s.persistent, dungeons: richDungeons } };
    const json = serialize(toSave(state, AT));
    const m = migrate(JSON.parse(json));
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    for (const c of [{}, ctx]) {
      const v = validateSave(m.save, c);
      expect(v.repaired).toEqual([]);
      expect(fromSave(v.save)).toEqual(state.persistent);
    }
  });

  it('loadGame V2 hợp lệ: nạp nguyên vẹn, không .bak', () => {
    const s = createInitialState();
    const text = serialize(toSave({ ...s, persistent: { ...s.persistent, dungeons: richDungeons } }, AT));
    const store = new MemoryStore({ [SAVE_KEY]: text });
    const r = loadGame(store, ctx);
    expect(r.kind).toBe('da-nap');
    if (r.kind !== 'da-nap') return;
    expect(r.repaired).toEqual([]);
    expect(r.state.persistent.dungeons).toEqual(richDungeons);
    expect(store.writes).toEqual([]);
  });

  it('loadGame V2 có dữ liệu hang xấu: sửa, báo, chép .bak bản gốc, khóa chính không đổi', () => {
    const raw = rawWith({ [HANG]: progress({ clearedRooms: ['phong-la'] }), 'hang-la': {} });
    const text = JSON.stringify(raw);
    const store = new MemoryStore({ [SAVE_KEY]: text });
    const r = loadGame(store, ctx);
    expect(r.kind).toBe('da-nap');
    if (r.kind !== 'da-nap') return;
    expect(r.repaired.length).toBeGreaterThan(0);
    expect(r.state.persistent.dungeons).toEqual({ [HANG]: progress() });
    expect(store.data.get(BACKUP_KEY)).toBe(text);
    expect(store.data.get(SAVE_KEY)).toBe(text);
  });

  it('defaultValidateContext (không truyền ctx) dùng DUNGEONS thật', () => {
    const s = createInitialState();
    const text = serialize(toSave({ ...s, persistent: { ...s.persistent, dungeons: richDungeons } }, AT));
    const r = loadGame(new MemoryStore({ [SAVE_KEY]: text }));
    expect(r.kind).toBe('da-nap');
    if (r.kind === 'da-nap') expect(r.state.persistent.dungeons).toEqual(richDungeons);
  });
});
