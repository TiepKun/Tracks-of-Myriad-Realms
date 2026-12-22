import { describe, expect, it } from 'vitest';
import {
  DOOR_LOCKED_TEXT, DUNGEONS, DUNGEON_HANG_RE_GAI, ROOM_HRG_CUA_RE, ROOM_HRG_HANH_LANG, ROOM_HRG_LONG_RE,
  ROOM_HRG_LOI_GAI, ROOM_HRG_THEM_RE,
} from '../../src/core/data/dungeons';
import { ENCOUNTERS } from '../../src/core/data/encounters';
import { FLAG_BAC_THEM_RE, FLAG_CHI_CONG_XONG, FLAG_VAO_HANG_RE_GAI } from '../../src/core/data/flags';
import { GAME_DATA } from '../../src/core/data/game-data';
import { REGIONS } from '../../src/core/data/regions';
import { speciesHpTable } from '../../src/core/data/species';
import { validateData, validateDungeonLayout } from '../../src/core/data/validate-data';
import { migrate } from '../../src/core/save/migrate';
import { fromSave, serialize, toSave } from '../../src/core/save/serialize';
import { validateSave } from '../../src/core/save/validate';
import { dungeonRegionView, doorLocked, progressOf, respawnPoint, roomOf } from '../../src/core/state/dungeon';
import type { DungeonProgress, GameState, PetInstance } from '../../src/core/state/types';
import { validateRegions } from '../../src/core/world/validate';
import { defaultSpawn } from '../../src/game/spawns';
import { livingEnemySlots } from '../../src/core/combat';
import type { RoundPlan } from '../../src/core/combat';
import { kinds, ok, reason, run, start, stateWith } from '../helpers/t039';
import type { Ok } from '../helpers/t039';

// T-137 (M6 §1, §2, §4): Khe Gai, năm phòng tuyến tính, cửa mở khi phòng xong, Đài Lửa Tinh, thua trong hang.

const FLAGS = ['nhan-bo-den', 'd03-ve-tram', 'tamed:nam-1', 'tamed:cu-1', 'tamed:oc-1', 'mo-luong-mua', FLAG_CHI_CONG_XONG];
const nam = (over: Partial<PetInstance> = {}): PetInstance => ({ uid: 'pet:nam-1', speciesId: 'nam-o', level: 2, hp: 36, bond: 0, isLoan: false, ...over });
const cu = (over: Partial<PetInstance> = {}): PetInstance => ({ uid: 'pet:cu-1', speciesId: 'cu-la-ban', level: 2, hp: 42, bond: 0, isLoan: false, ...over });
const oc = (over: Partial<PetInstance> = {}): PetInstance => ({ uid: 'pet:oc-1', speciesId: 'oc-bac-thang', level: 2, hp: 44, bond: 0, isLoan: false, ...over });
const EMPTY: DungeonProgress = { clearedRooms: [], activeBrazier: null, litBraziers: [], bossDefeated: false };

/** Đội ba pet, đứng ở `regionId` với tiến trình hang cho trước. */
function at(regionId: string, prog: Partial<DungeonProgress> | null = {}, pets: PetInstance[] = [cu(), nam(), oc()], over: Partial<GameState['persistent']> = {}): GameState {
  const dungeons = prog === null ? {} : { [DUNGEON_HANG_RE_GAI]: { ...EMPTY, ...prog } };
  const flags = [...FLAGS, ...(prog === null ? [] : [FLAG_VAO_HANG_RE_GAI])];
  return stateWith(pets, { regionId, checkpointId: regionId, flags, dungeons, ...over });
}
const prog = (s: GameState): DungeonProgress => progressOf(s.persistent, DUNGEON_HANG_RE_GAI);
const gate = (gateId: string) => ({ kind: 'UseGate', gateId }) as const;
const spawnOf = (regionId: string, spawnId: string) => REGIONS[regionId]!.spawns[spawnId]!;

/** Đánh thường mọi pet còn sống vào địch sống trái nhất tới khi hết trận (trận nhiều địch cần chọn ô địch). */
function playOut(state: GameState, maxRounds = 40): { state: GameState; last: Ok } {
  let s = state;
  for (let i = 0; i < maxRounds; i++) {
    const b = s.session.battle!;
    const target = livingEnemySlots(b.enemies)[0]!;
    const commands: RoundPlan['commands'] = {};
    for (const uid of b.slots) if (uid !== null && b.fighters[uid]!.hp > 0) commands[uid] = { kind: 'danh-thuong', targetEnemySlot: target };
    const r = ok(s, { kind: 'SubmitRound', plan: { round: b.round, commands } });
    s = r.state;
    if (s.session.battle === null) return { state: s, last: r };
  }
  throw new Error('Trận không kết thúc.');
}

/** Bắt đầu trận chặn cửa và đánh tới hết (boss: hạ HP trước để test nhanh). */
function win(s: GameState, encounterId: string, foeHp?: number) {
  let b = start(s, encounterId);
  if (foeHp !== undefined) {
    const battle = structuredClone(b.session.battle!);
    for (const e of battle.enemies) if (e) e.hp = Math.min(e.hp, foeHp);
    b = { ...b, session: { ...b.session, battle } };
  }
  return playOut(b, 40);
}

describe('T-137 dữ liệu hang', () => {
  it('validateData, validateRegions và bố cục hang hợp lệ', () => {
    expect(validateData()).toEqual([]);
    expect(validateRegions(REGIONS)).toEqual([]);
    expect(validateDungeonLayout(DUNGEONS, REGIONS, ENCOUNTERS)).toEqual([]);
  });
  it('năm phòng theo bảng §2: vùng = phòng, lục địa hang-re-gai, trận chặn cửa và Đài đúng phòng', () => {
    const d = DUNGEONS[DUNGEON_HANG_RE_GAI]!;
    expect(d.rooms.map((r) => r.id)).toEqual([ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_HANH_LANG, ROOM_HRG_THEM_RE, ROOM_HRG_LONG_RE]);
    expect(d.rooms.map((r) => r.encounterId ?? null)).toEqual(['hang-cua-re', 'hang-loi-gai', 'hang-hanh-lang', null, 'hang-me-re']);
    expect(d.rooms.filter((r) => r.brazier).map((r) => r.id)).toEqual([ROOM_HRG_LOI_GAI, ROOM_HRG_THEM_RE]);
    for (const r of d.rooms) expect(REGIONS[r.id]).toMatchObject({ id: r.id, continentId: 'hang-re-gai' });
    for (const id of ['hang-cua-re', 'hang-loi-gai', 'hang-hanh-lang', 'hang-me-re']) {
      expect(ENCOUNTERS[id]).toMatchObject({ tameable: false, elementCounter: true });
    }
  });
  it('validateDungeonLayout bắt lỗi bố cục: cổng vào sai, thiếu Đài, cửa nhảy phòng, trận thuần hóa được', () => {
    const d = DUNGEONS[DUNGEON_HANG_RE_GAI]!;
    const badEntrance = { ...d, entrance: { ...d.entrance!, gateId: 'khong-co' } };
    expect(validateDungeonLayout({ [d.id]: badEntrance }, REGIONS, ENCOUNTERS).join('\n')).toContain('khong-co');
    const noBrazier = { ...REGIONS[ROOM_HRG_LOI_GAI]!, interactables: REGIONS[ROOM_HRG_LOI_GAI]!.interactables.filter((i) => i.kind !== 'brazier') };
    expect(validateDungeonLayout(DUNGEONS, { ...REGIONS, [ROOM_HRG_LOI_GAI]: noBrazier }, ENCOUNTERS).length).toBeGreaterThan(0);
    const r1 = REGIONS[ROOM_HRG_CUA_RE]!;
    const skip = { ...r1, links: [...r1.links, { gateId: 'cua-hrg-2', toRegion: ROOM_HRG_HANH_LANG, toSpawn: 'vao' }] };
    expect(validateDungeonLayout(DUNGEONS, { ...REGIONS, [ROOM_HRG_CUA_RE]: skip }, ENCOUNTERS).length).toBeGreaterThan(0);
    const tame = { ...ENCOUNTERS['hang-cua-re']!, tameable: true };
    expect(validateDungeonLayout(DUNGEONS, REGIONS, { ...ENCOUNTERS, 'hang-cua-re': tame }).length).toBeGreaterThan(0);
  });
});

describe('T-137 Khe Gai và lần đầu vào hang', () => {
  const outside = (flags: string[]) => stateWith([cu(), nam(), oc()], { regionId: 'loi-re', flags });
  it('chưa có cờ kết demo: gai tím chặn khe', () => {
    expect(reason(outside(FLAGS.filter((f) => f !== FLAG_CHI_CONG_XONG)), gate('khe-gai'))).toBe('Gai tím chặn khe. Có tiếng ai đó vọng ra…');
  });
  it('lần đầu vào: sang Cửa Rễ, đặt cờ vào hang, lời Nhà Chinh Phục, tạo tiến trình rỗng, lưu', () => {
    const r = ok(outside(FLAGS), gate('khe-gai'));
    expect(r.persist).toBe(true);
    expect(r.state.persistent).toMatchObject({ regionId: ROOM_HRG_CUA_RE, checkpointId: ROOM_HRG_CUA_RE });
    expect(r.state.session.hero).toEqual({ x: spawnOf(ROOM_HRG_CUA_RE, 'vao').x, z: spawnOf(ROOM_HRG_CUA_RE, 'vao').z });
    expect(r.state.persistent.flags).toContain(FLAG_VAO_HANG_RE_GAI);
    expect(r.state.persistent.dungeons[DUNGEON_HANG_RE_GAI]).toEqual(EMPTY);
    expect(kinds(r.events)).toEqual(['region-entered', 'dungeon-entered']);
    const entered = r.events[1] as Extract<(typeof r.events)[number], { kind: 'dungeon-entered' }>;
    expect(entered.lines).toHaveLength(1);
    expect(entered.lines[0]).toContain('Nhạn');
  });
  it('vào lại: không lặp lời, không đổi tiến trình', () => {
    const inside = ok(outside(FLAGS), gate('khe-gai')).state;
    const back = ok(inside, gate('ra-loi-re')).state;
    expect(back.persistent.regionId).toBe('loi-re');
    expect(back.session.hero).toEqual({ x: spawnOf('loi-re', 'tu-khe-gai').x, z: spawnOf('loi-re', 'tu-khe-gai').z });
    const again = ok(back, gate('khe-gai'));
    expect(kinds(again.events)).toEqual(['region-entered']);
    expect(again.state.persistent.flags.filter((f) => f === FLAG_VAO_HANG_RE_GAI)).toHaveLength(1);
  });
  it('tất định và không đột biến đầu vào', () => {
    expect(run(outside(FLAGS), gate('khe-gai'))).toEqual(run(outside(FLAGS), gate('khe-gai')));
  });
});

describe('T-137 cửa phòng và trận chặn cửa', () => {
  it('cửa đi tiếp khóa tới khi phòng xong; cửa lùi luôn mở', () => {
    const s = at(ROOM_HRG_CUA_RE);
    expect(reason(s, gate('cua-hrg-2'))).toBe(DOOR_LOCKED_TEXT);
    expect(ok(s, gate('ra-loi-re')).state.persistent.regionId).toBe('loi-re');
    expect(doorLocked(s.persistent, ROOM_HRG_LOI_GAI, ROOM_HRG_CUA_RE, GAME_DATA.dungeons)).toBe(false);
    expect(dungeonRegionView(REGIONS[ROOM_HRG_CUA_RE]!, s.persistent, GAME_DATA)).toEqual({ lockedGates: ['cua-hrg-2'], clearedEncounters: [] });
  });
  it('thắng Cửa Rễ: gai tan (Nấm Ô chạy về rừng), phòng xong, không thuần hóa, cửa mở', () => {
    const { state, last } = win(at(ROOM_HRG_CUA_RE), 'hang-cua-re');
    expect(state.persistent.pendingTaming).toBeNull();
    expect(last.events).toContainEqual({ kind: 'gai-tan', encounterId: 'hang-cua-re', speciesIds: ['nam-o'] });
    expect(last.events).toContainEqual({ kind: 'room-cleared', dungeonId: DUNGEON_HANG_RE_GAI, roomId: ROOM_HRG_CUA_RE });
    expect(last.persist).toBe(true);
    expect(prog(state).clearedRooms).toEqual([ROOM_HRG_CUA_RE]);
    expect(dungeonRegionView(REGIONS[ROOM_HRG_CUA_RE]!, state.persistent, GAME_DATA)).toEqual({ lockedGates: [], clearedEncounters: ['gap-hang-cua-re'] });
    const next = ok(state, gate('cua-hrg-2'));
    expect(next.state.persistent.regionId).toBe(ROOM_HRG_LOI_GAI);
    expect(reason(state, { kind: 'StartEncounter', encounterId: 'hang-cua-re' })).toBe('Gai ở đây đã tan.');
  });
  it('HP không tự hồi sau trận trong hang', () => {
    const { state } = win(at(ROOM_HRG_CUA_RE), 'hang-cua-re');
    const hurt = state.persistent.pets.some((p) => p.hp < speciesHpTable()[p.speciesId]!.hpByLevel[p.level - 1]!);
    expect(hurt).toBe(true);
  });
  it('Hành Lang Gai: gai tan báo cả Bọ Đèn và Nấm Ô; Lõi Gai không báo chạy về rừng', () => {
    const hl = win(at(ROOM_HRG_HANH_LANG, { clearedRooms: [ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI] }), 'hang-hanh-lang');
    expect(hl.last.events).toContainEqual({ kind: 'gai-tan', encounterId: 'hang-hanh-lang', speciesIds: ['bo-den', 'nam-o'] });
    const lg = win(at(ROOM_HRG_LOI_GAI, { clearedRooms: [ROOM_HRG_CUA_RE] }), 'hang-loi-gai');
    expect(kinds(lg.last.events)).not.toContain('gai-tan');
    expect(prog(lg.state).clearedRooms).toEqual([ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI]);
  });
  it('Thềm Rễ không có trận: xong ngay khi bước vào, cửa sang Lòng Rễ mở', () => {
    const s = at(ROOM_HRG_HANH_LANG, { clearedRooms: [ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_HANH_LANG] });
    const r = ok(s, gate('cua-hrg-4'));
    expect(kinds(r.events)).toEqual(['region-entered', 'room-cleared']);
    expect(prog(r.state).clearedRooms).toContain(ROOM_HRG_THEM_RE);
    expect(ok(r.state, gate('cua-hrg-5')).state.persistent.regionId).toBe(ROOM_HRG_LONG_RE);
    // Vào lại không phát lần nữa.
    const back = ok(ok(r.state, gate('cua-ve-hrg-3')).state, gate('cua-hrg-4'));
    expect(kinds(back.events)).toEqual(['region-entered']);
  });
  it('thắng boss: phòng xong, bossDefeated, sự kiện boss-defeated; không gai-tan; không thuần hóa', () => {
    const cleared = [ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_HANH_LANG, ROOM_HRG_THEM_RE];
    const { state, last } = win(at(ROOM_HRG_LONG_RE, { clearedRooms: cleared }), 'hang-me-re', 10);
    expect(prog(state).bossDefeated).toBe(true);
    expect(prog(state).clearedRooms).toEqual([...cleared, ROOM_HRG_LONG_RE]);
    expect(kinds(last.events)).toContain('boss-defeated');
    expect(kinds(last.events)).not.toContain('gai-tan');
    expect(state.persistent.pendingTaming).toBeNull();
    expect(reason(state, { kind: 'StartEncounter', encounterId: 'hang-me-re' })).toBe('Gai ở đây đã tan.');
  });
});

describe('T-137 Đài Lửa Tinh', () => {
  const use = { kind: 'UseBrazier', brazierId: 'dai-lua-tinh-1' } as const;
  it('thắp lần đầu: hồi đầy cả đội, Đài kích hoạt, điểm hồi sinh, lưu', () => {
    const s = at(ROOM_HRG_LOI_GAI, { clearedRooms: [ROOM_HRG_CUA_RE] }, [cu({ hp: 3 }), nam({ hp: 0 }), oc({ hp: 10 })]);
    const r = ok(s, use);
    expect(r.persist).toBe(true);
    expect(r.events).toEqual([
      { kind: 'brazier-used', dungeonId: DUNGEON_HANG_RE_GAI, roomId: ROOM_HRG_LOI_GAI, first: true },
      { kind: 'party-healed' },
    ]);
    expect(r.state.persistent.pets.map((p) => p.hp)).toEqual([42, 36, 44]);
    expect(prog(r.state)).toMatchObject({ litBraziers: [ROOM_HRG_LOI_GAI], activeBrazier: ROOM_HRG_LOI_GAI });
    expect(r.state.persistent.checkpointId).toBe(ROOM_HRG_LOI_GAI);
  });
  it('dùng lại: vẫn hồi và lưu, không thắp lặp', () => {
    const lit = ok(at(ROOM_HRG_LOI_GAI), use).state;
    const r = ok({ ...lit, persistent: { ...lit.persistent, pets: lit.persistent.pets.map((p) => ({ ...p, hp: 1 })) } }, use);
    expect(r.events[0]).toMatchObject({ kind: 'brazier-used', first: false });
    expect(prog(r.state).litBraziers).toEqual([ROOM_HRG_LOI_GAI]);
    expect(r.state.persistent.pets.every((p) => p.hp > 1)).toBe(true);
  });
  it('Đài 2 chuyển điểm hồi sinh; Đài cũ vẫn đã thắp', () => {
    const s = at(ROOM_HRG_THEM_RE, { litBraziers: [ROOM_HRG_LOI_GAI], activeBrazier: ROOM_HRG_LOI_GAI });
    const r = ok(s, { kind: 'UseBrazier', brazierId: 'dai-lua-tinh-2' });
    expect(prog(r.state)).toMatchObject({ litBraziers: [ROOM_HRG_LOI_GAI, ROOM_HRG_THEM_RE], activeBrazier: ROOM_HRG_THEM_RE });
  });
  it('từ chối: phòng không có Đài, sai id, ngoài hang, đang trận', () => {
    expect(reason(at(ROOM_HRG_CUA_RE), use)).toContain('Đài Lửa Tinh');
    expect(reason(at(ROOM_HRG_LOI_GAI), { kind: 'UseBrazier', brazierId: 'dai-lua-tinh-2' })).toContain('Đài Lửa Tinh');
    expect(reason(stateWith([nam()], { regionId: 'loi-re' }), use)).toContain('Đài Lửa Tinh');
    const fighting = start(at(ROOM_HRG_LOI_GAI, { clearedRooms: [ROOM_HRG_CUA_RE] }), 'hang-loi-gai');
    expect(run(fighting, use).ok).toBe(false);
  });
  it('Về cửa hang: cần Đài của phòng đã thắp; ra Khe Gai ở Lối Rễ, lưu', () => {
    expect(reason(at(ROOM_HRG_LOI_GAI), { kind: 'LeaveDungeon' })).toContain('thắp');
    expect(reason(at(ROOM_HRG_CUA_RE), { kind: 'LeaveDungeon' })).toContain('Đài Lửa Tinh');
    const lit = ok(at(ROOM_HRG_LOI_GAI), use).state;
    const r = ok(lit, { kind: 'LeaveDungeon' });
    expect(r.persist).toBe(true);
    expect(r.events).toEqual([{ kind: 'region-entered', regionId: 'loi-re', spawnId: 'tu-khe-gai' }]);
    expect(r.state.persistent).toMatchObject({ regionId: 'loi-re', checkpointId: 'loi-re' });
    expect(r.state.session.hero).toEqual({ x: spawnOf('loi-re', 'tu-khe-gai').x, z: spawnOf('loi-re', 'tu-khe-gai').z });
    expect(prog(r.state)).toEqual(prog(lit)); // tiến trình giữ nguyên
  });
});

describe('T-137 thua trong hang', () => {
  const weak = (): PetInstance[] => [nam({ level: 1, hp: 2 }), cu({ level: 1, hp: 2 }), oc({ level: 1, hp: 2 })];
  it('có Đài kích hoạt: về cạnh Đài, cả đội hồi đầy, phòng đã xong giữ nguyên, trận dở tính lại', () => {
    const cleared = [ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI];
    const s = at(ROOM_HRG_HANH_LANG, { clearedRooms: cleared, litBraziers: [ROOM_HRG_LOI_GAI], activeBrazier: ROOM_HRG_LOI_GAI }, weak());
    const { state, last } = playOut(start(s, 'hang-hanh-lang'));
    expect(last.events).toContainEqual({ kind: 'battle-ended', encounterId: 'hang-hanh-lang', result: 'thua' });
    expect(last.events).toContainEqual({ kind: 'region-entered', regionId: ROOM_HRG_LOI_GAI, spawnId: 'dai' });
    expect(state.persistent).toMatchObject({ regionId: ROOM_HRG_LOI_GAI, checkpointId: ROOM_HRG_LOI_GAI });
    expect(state.session.hero).toEqual({ x: spawnOf(ROOM_HRG_LOI_GAI, 'dai').x, z: spawnOf(ROOM_HRG_LOI_GAI, 'dai').z });
    expect(state.persistent.pets.map((p) => p.hp)).toEqual([30, 36, 38]);
    expect(prog(state).clearedRooms).toEqual(cleared);
    // Trận dở đánh lại được từ đầu.
    const again = ok(ok(state, gate('cua-hrg-3')).state, { kind: 'StartEncounter', encounterId: 'hang-hanh-lang' });
    expect(again.state.session.battle!.round).toBe(1);
  });
  it('chưa có Đài nào: về cửa phòng 1', () => {
    const { state, last } = playOut(start(at(ROOM_HRG_CUA_RE, {}, weak()), 'hang-cua-re'));
    expect(last.events).toContainEqual({ kind: 'region-entered', regionId: ROOM_HRG_CUA_RE, spawnId: 'vao' });
    expect(state.persistent.regionId).toBe(ROOM_HRG_CUA_RE);
    expect(prog(state).clearedRooms).toEqual([]);
  });
  it('thua ngoài hang giữ luật cũ: về Trạm', () => {
    const s = stateWith([nam({ level: 1, hp: 1 })], { regionId: 'loi-re', flags: FLAGS });
    const { last } = playOut(start(s, 'gap-nam-o'));
    expect(last.events).toContainEqual({ kind: 'region-entered', regionId: 'tram-giao-gioi', spawnId: 'bat-dau' });
  });
  it('respawnPoint: Đài không còn trong dữ liệu thì về phòng 1', () => {
    const d = DUNGEONS[DUNGEON_HANG_RE_GAI]!;
    expect(respawnPoint({ dungeons: {} }, d)).toEqual({ regionId: ROOM_HRG_CUA_RE, spawnId: 'vao' });
    const p = { dungeons: { [d.id]: { ...EMPTY, activeBrazier: ROOM_HRG_CUA_RE } } };
    expect(respawnPoint(p, d)).toEqual({ regionId: ROOM_HRG_CUA_RE, spawnId: 'vao' });
    expect(respawnPoint({ dungeons: { [d.id]: { ...EMPTY, activeBrazier: ROOM_HRG_THEM_RE } } }, d)).toEqual({ regionId: ROOM_HRG_THEM_RE, spawnId: 'dai' });
  });
  it('đội kiệt sức trong hang được nhắc nghỉ ở Đài', () => {
    const s = at(ROOM_HRG_CUA_RE, {}, [nam({ hp: 0 }), cu({ hp: 0 }), oc({ hp: 0 })]);
    expect(reason(s, { kind: 'StartEncounter', encounterId: 'hang-cua-re' })).toContain('Đài Lửa Tinh');
  });
});

describe('T-137 bản lưu và điểm xuất hiện', () => {
  it('tiến trình hang khứ hồi qua bản lưu V2 không sửa', () => {
    const s = at(ROOM_HRG_THEM_RE, {
      clearedRooms: [ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_HANH_LANG, ROOM_HRG_THEM_RE],
      litBraziers: [ROOM_HRG_LOI_GAI, ROOM_HRG_THEM_RE], activeBrazier: ROOM_HRG_THEM_RE,
    });
    const m = migrate(JSON.parse(serialize(toSave(s, '2026-12-23T00:00:00.000Z'))));
    if (!m.ok) throw new Error(m.reason);
    const v = validateSave(m.save, { species: speciesHpTable() });
    expect(v.repaired).toEqual([]);
    const back = fromSave(v.save);
    expect(back.regionId).toBe(ROOM_HRG_THEM_RE);
    expect(back.dungeons).toEqual(s.persistent.dungeons);
  });
  it('nạp lại trong phòng: cạnh Đài nếu Đài phòng này đang kích hoạt, còn lại cửa vào', () => {
    const lit = { dungeons: { [DUNGEON_HANG_RE_GAI]: { ...EMPTY, litBraziers: [ROOM_HRG_LOI_GAI], activeBrazier: ROOM_HRG_LOI_GAI } } };
    expect(defaultSpawn(ROOM_HRG_LOI_GAI, lit)).toBe('dai');
    expect(defaultSpawn(ROOM_HRG_HANH_LANG, lit)).toBe('vao');
    expect(defaultSpawn(ROOM_HRG_LOI_GAI)).toBe('vao');
    expect(defaultSpawn('loi-re', lit)).toBe('tu-tram');
  });
  it('roomOf: chỉ phòng hang', () => {
    expect(roomOf(ROOM_HRG_LONG_RE, GAME_DATA.dungeons)?.index).toBe(4);
    expect(roomOf('loi-re', GAME_DATA.dungeons)).toBeUndefined();
  });
});

describe('T-137 Gờ Đá Thềm Rễ', () => {
  const s = (over: Partial<GameState['persistent']> = {}) =>
    at(ROOM_HRG_THEM_RE, { clearedRooms: [ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_HANH_LANG, ROOM_HRG_THEM_RE] }, [cu(), nam(), oc()],
      { followerUid: 'pet:oc-1', followerVisible: true, ...over });
  it('Ốc đi theo dựng bậc; Hạt Mưa trên gờ nhặt một lần; không chặn cửa Lòng Rễ', () => {
    const inspect = { kind: 'InspectClue', clueId: 'hat-them-re' } as const;
    expect(reason(s(), inspect)).toContain('chưa mở');
    expect(reason(s({ followerUid: 'pet:nam-1' }), { kind: 'UseFieldAbility', obstacleId: 'go-them-re' })).toContain('Ốc Bậc Thang');
    const up = ok(s(), { kind: 'UseFieldAbility', obstacleId: 'go-them-re' });
    expect(up.state.persistent.flags).toContain(FLAG_BAC_THEM_RE);
    const before = up.state.persistent.inventory['hat-mua'] ?? 0;
    const got = ok(up.state, inspect);
    expect(got.state.persistent.inventory['hat-mua']).toBe(before + 1);
    expect(got.state.persistent.claimedRewardIds).toContain('them-re-hat-mua');
    expect(ok(got.state, inspect).persist).toBe(false);
    expect(ok(s(), gate('cua-hrg-5')).state.persistent.regionId).toBe(ROOM_HRG_LONG_RE);
  });
});
