import { describe, expect, it } from 'vitest';
import {
  DUNGEON_HANG_RE_GAI, ROOM_HRG_CUA_RE, ROOM_HRG_HANH_LANG, ROOM_HRG_LONG_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_THEM_RE,
} from '../../src/core/data/dungeons';
import { FLAG_GAP_NHAN_O_TRAM, FLAG_NHAN_DUOC_CUU } from '../../src/core/data/flags';
import { NHAN_RESCUE_LINES } from '../../src/core/data/npcs';
import { loadGame } from '../../src/core/save/load';
import { migrate } from '../../src/core/save/migrate';
import { serialize, toSave } from '../../src/core/save/serialize';
import { BACKUP_KEY, SAVE_KEY } from '../../src/core/save/types';
import { validateSave } from '../../src/core/save/validate';
import { createInitialState } from '../../src/core/state/initial';
import type { DungeonProgress, GameState } from '../../src/core/state/types';
import { SPECIES } from '../fixtures/species';
import { MemoryStore } from '../helpers/memory-store';

// T-140: bản lưu đã thắng boss trước T-140 (bossDefeated=true mà thiếu cờ nhan-duoc-cuu) được bù khi tải: móc sau boss
// chạy bù đúng một lần (cờ + lời cứu), không tính là "sửa lỗi", không chép .bak, không đánh lại boss.

const AT = '2026-12-23T00:00:00.000Z';
const HANG = DUNGEON_HANG_RE_GAI;
const ALL = [ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_HANH_LANG, ROOM_HRG_THEM_RE, ROOM_HRG_LONG_RE];
const BASE_FLAGS = ['nhan-bo-den', 'd03-ve-tram', 'mo-luong-mua', 'chi-cong-xong', 'vao-hang-re-gai'];

function stateWith(flags: string[], prog: Partial<DungeonProgress> | null, regionId = ROOM_HRG_LONG_RE): GameState {
  const s = createInitialState();
  const dungeons = prog === null ? {} : {
    [HANG]: { clearedRooms: [], activeBrazier: null, litBraziers: [], bossDefeated: false, ...prog },
  };
  return {
    ...s,
    persistent: { ...s.persistent, hero: { body: 'nu', calling: 'do-dau', outfit: 'nguoi-lang-thang' }, regionId, checkpointId: regionId, flags, dungeons },
  };
}
const storeOf = (state: GameState) => new MemoryStore({ [SAVE_KEY]: serialize(toSave(state, AT)) });
const ctx = { species: SPECIES };
const WON: Partial<DungeonProgress> = {
  clearedRooms: ALL, bossDefeated: true, litBraziers: [ROOM_HRG_LOI_GAI, ROOM_HRG_THEM_RE], activeBrazier: ROOM_HRG_THEM_RE,
};

describe('T-140 bù cờ cứu Nhạn khi tải', () => {
  it('bản lưu đã thắng boss mà thiếu cờ: tải xong có cờ và lời cứu (backfill), không báo sửa, không chép .bak', () => {
    const store = storeOf(stateWith(BASE_FLAGS, WON));
    const r = loadGame(store, ctx);
    if (r.kind !== 'da-nap') throw new Error(r.kind);
    expect(r.repaired).toEqual([]);
    expect(r.state.persistent.flags).toEqual([...BASE_FLAGS, FLAG_NHAN_DUOC_CUU]);
    expect(r.backfill).toEqual([expect.objectContaining({ kind: 'npc-rescued', npcId: 'nhan', lines: NHAN_RESCUE_LINES })]);
    expect(r.state.persistent.dungeons[HANG]).toEqual({ ...WON });
    expect(store.data.has(BACKUP_KEY)).toBe(false);
    expect(store.writes).toEqual([]); // loadGame không ghi khóa chính
  });
  it('đã ghi lại sau lần bù: tải lại không bù lần hai, cờ giữ nguyên', () => {
    const first = loadGame(storeOf(stateWith(BASE_FLAGS, WON)), ctx);
    if (first.kind !== 'da-nap') throw new Error(first.kind);
    const again = loadGame(storeOf(first.state), ctx);
    if (again.kind !== 'da-nap') throw new Error(again.kind);
    expect(again.backfill ?? []).toEqual([]);
    expect(again.state.persistent.flags.filter((f) => f === FLAG_NHAN_DUOC_CUU)).toHaveLength(1);
    expect(again.state).toEqual(first.state);
  });
  it('phòng boss đã xong mà bossDefeated=false (T-154 suy ra đã thắng): cũng bù cờ cứu', () => {
    const r = loadGame(storeOf(stateWith(BASE_FLAGS, { clearedRooms: ALL, bossDefeated: false })), ctx);
    if (r.kind !== 'da-nap') throw new Error(r.kind);
    expect(r.repaired.length).toBe(1); // lỗi bossDefeated vẫn được báo như T-154
    expect(r.state.persistent.flags).toContain(FLAG_NHAN_DUOC_CUU);
    expect((r.backfill ?? []).map((e) => e.kind)).toEqual(['npc-rescued']);
  });
  it('chưa thắng boss, chưa vào hang, bản V1, đã có cờ: không bù gì', () => {
    const cases: MemoryStore[] = [
      storeOf(stateWith(BASE_FLAGS, { clearedRooms: [ROOM_HRG_CUA_RE] })),
      storeOf(stateWith(BASE_FLAGS, null, 'loi-re')),
      storeOf(stateWith([...BASE_FLAGS, FLAG_NHAN_DUOC_CUU, FLAG_GAP_NHAN_O_TRAM], WON)),
    ];
    const v1 = toSave(stateWith(BASE_FLAGS, null, 'loi-re'), AT) as unknown as Record<string, unknown>;
    delete v1.dungeons;
    cases.push(new MemoryStore({ [SAVE_KEY]: JSON.stringify({ ...v1, version: 1 }) }));
    for (const store of cases) {
      const r = loadGame(store, ctx);
      if (r.kind !== 'da-nap') throw new Error(r.kind);
      expect(r.backfill ?? []).toEqual([]);
      expect(r.state.persistent.flags.filter((f) => f === FLAG_NHAN_DUOC_CUU).length).toBeLessThanOrEqual(1);
    }
  });
  it('validateSave và di trú giữ cờ mới, không báo, idempotent', () => {
    const flags = [...BASE_FLAGS, FLAG_NHAN_DUOC_CUU, FLAG_GAP_NHAN_O_TRAM];
    const raw = JSON.parse(serialize(toSave(stateWith(flags, WON), AT)));
    const r = validateSave(raw, ctx);
    expect(r.repaired).toEqual([]);
    expect(r.save.flags).toEqual(flags);
    expect(validateSave(JSON.parse(JSON.stringify(r.save)), ctx).save).toEqual(r.save);
    const v1 = { ...raw, version: 1 };
    delete v1.dungeons;
    const m = migrate(v1);
    if (!m.ok) throw new Error(m.reason);
    expect(validateSave(m.save, ctx).save.flags).toEqual(flags);
  });
});
