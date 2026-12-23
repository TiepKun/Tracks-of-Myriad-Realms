import { describe, expect, it } from 'vitest';
import {
  DUNGEONS, DUNGEON_HANG_RE_GAI, ROOM_HRG_CUA_RE, ROOM_HRG_HANH_LANG, ROOM_HRG_LONG_RE, ROOM_HRG_LOI_GAI,
  ROOM_HRG_THEM_RE, type DungeonDef,
} from '../../src/core/data/dungeons';
import { ENCOUNTERS } from '../../src/core/data/encounters';
import { FLAG_CHI_CONG_XONG, FLAG_GAP_NHAN_O_TRAM, FLAG_NHAN_DUOC_CUU, FLAG_VAO_HANG_RE_GAI, KNOWN_FLAGS } from '../../src/core/data/flags';
import {
  DIEP_AFTER_RESCUE_LINES, NHAN_RESCUE_LINES, NHAN_RESCUE_NARRATION, NPCS, REPEAT_D03_LINES,
} from '../../src/core/data/npcs';
import { REGIONS } from '../../src/core/data/regions';
import { validateData, validateDungeonLayout } from '../../src/core/data/validate-data';
import { afterBossDefeated, backfillBossHooks, clearRoom, progressOf, roomOf } from '../../src/core/state/dungeon';
import type { DungeonProgress, GameState, PersistentState, PetInstance } from '../../src/core/state/types';
import { validateRegions } from '../../src/core/world/validate';
import { findInteractable } from '../../src/game/interact';
import { livingEnemySlots } from '../../src/core/combat';
import type { RoundPlan } from '../../src/core/combat';
import { kinds, ok, reason, start, stateWith } from '../helpers/t039';

// T-140 (M6 §5): thắng Mẹ Rễ Ngược thì cứu Nhạn (cờ, lời cứu), Nhạn ở Trạm Giao Giới có hội thoại mới, Diệp có lời mới.
// Móc `afterBossDefeated` chạy ở core khi `bossDefeated` chuyển true, không phụ thuộc màn trận.

const HANG = DUNGEON_HANG_RE_GAI;
const BEFORE_BOSS = [ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_HANH_LANG, ROOM_HRG_THEM_RE];
const ALL_ROOMS = [...BEFORE_BOSS, ROOM_HRG_LONG_RE];
const FLAGS = ['nhan-bo-den', 'd03-ve-tram', 'tamed:nam-1', 'tamed:cu-1', 'tamed:oc-1', 'mo-luong-mua', FLAG_CHI_CONG_XONG, FLAG_VAO_HANG_RE_GAI];
const nam = (): PetInstance => ({ uid: 'pet:nam-1', speciesId: 'nam-o', level: 2, hp: 36, bond: 0, isLoan: false });
const cu = (): PetInstance => ({ uid: 'pet:cu-1', speciesId: 'cu-la-ban', level: 2, hp: 42, bond: 0, isLoan: false });
const oc = (): PetInstance => ({ uid: 'pet:oc-1', speciesId: 'oc-bac-thang', level: 2, hp: 44, bond: 0, isLoan: false });
const EMPTY: DungeonProgress = { clearedRooms: [], activeBrazier: null, litBraziers: [], bossDefeated: false };

function at(regionId: string, prog: Partial<DungeonProgress> | null, flags: string[] = FLAGS): GameState {
  const dungeons = prog === null ? {} : { [HANG]: { ...EMPTY, ...prog } };
  return stateWith([cu(), nam(), oc()], { regionId, checkpointId: regionId, flags, dungeons });
}
const bossRef = () => roomOf(ROOM_HRG_LONG_RE, DUNGEONS)!;
const rescued = {
  kind: 'npc-rescued', dungeonId: HANG, roomId: ROOM_HRG_LONG_RE, npcId: 'nhan',
  narration: NHAN_RESCUE_NARRATION, lines: NHAN_RESCUE_LINES,
} as const;

describe('T-140 dữ liệu cứu Nhạn', () => {
  it('hang có rescue trỏ tới Nhạn và cờ nhan-duoc-cuu; cờ mới có trong KNOWN_FLAGS', () => {
    expect(DUNGEONS[HANG]!.rescue).toMatchObject({ npcId: 'nhan', flag: FLAG_NHAN_DUOC_CUU });
    expect(FLAG_GAP_NHAN_O_TRAM).toBe('gap-nhan-o-tram');
    expect(KNOWN_FLAGS).toEqual(expect.arrayContaining([FLAG_NHAN_DUOC_CUU, FLAG_GAP_NHAN_O_TRAM]));
  });
  it('lời cứu: Nhạn nói 3–4 câu, có Diệp và Biển Treo (M6 §5)', () => {
    expect(NHAN_RESCUE_LINES.length).toBeGreaterThanOrEqual(3);
    expect(NHAN_RESCUE_LINES.length).toBeLessThanOrEqual(4);
    const all = NHAN_RESCUE_LINES.join(' ');
    expect(all).toContain('Diệp');
    expect(all).toContain('Biển Treo');
    expect(all).toContain('sơ tán');
    expect(NHAN_RESCUE_NARRATION).toContain('Rễ');
  });
  it('Nhạn là NPC ở Trạm, chỉ hiện khi đã có cờ cứu; dữ liệu vùng và hang hợp lệ', () => {
    expect(NPCS.nhan).toMatchObject({ id: 'nhan', name: 'Nhạn', regionId: 'tram-giao-gioi', metFlag: FLAG_GAP_NHAN_O_TRAM });
    const spot = REGIONS['tram-giao-gioi']!.interactables.find((i) => i.id === 'nhan');
    expect(spot).toMatchObject({ kind: 'npc', requiresFlags: [FLAG_NHAN_DUOC_CUU] });
    expect(validateRegions(REGIONS)).toEqual([]);
    expect(validateData()).toEqual([]);
  });
  it('validateDungeonLayout bắt rescue sai: cờ lạ, NPC không có, NPC không chờ cờ cứu', () => {
    const d = DUNGEONS[HANG]!;
    const bad = (rescue: DungeonDef['rescue']) => validateDungeonLayout({ [HANG]: { ...d, rescue } }, REGIONS, ENCOUNTERS);
    expect(bad({ ...d.rescue!, flag: 'co-la' }).join('\n')).toContain('co-la');
    expect(bad({ ...d.rescue!, npcId: 'khong-co' }).join('\n')).toContain('khong-co');
    expect(bad({ ...d.rescue!, flag: FLAG_CHI_CONG_XONG }).length).toBeGreaterThan(0);
  });
});

describe('T-140 móc afterBossDefeated (không qua trận)', () => {
  it('đặt cờ nhan-duoc-cuu và phát npc-rescued, không đổi gì khác', () => {
    const p = at(ROOM_HRG_LONG_RE, { clearedRooms: ALL_ROOMS, bossDefeated: true }).persistent;
    const r = afterBossDefeated(p, bossRef());
    expect(r.persistent.flags).toEqual([...p.flags, FLAG_NHAN_DUOC_CUU]);
    expect(r.events).toEqual([rescued]);
    expect({ ...r.persistent, flags: p.flags }).toEqual(p);
  });
  it('chạy lại khi đã có cờ: không đổi, không phát gì (chống xử lý lặp)', () => {
    const p = at(ROOM_HRG_LONG_RE, { clearedRooms: ALL_ROOMS, bossDefeated: true }, [...FLAGS, FLAG_NHAN_DUOC_CUU]).persistent;
    const r = afterBossDefeated(p, bossRef());
    expect(r.persistent).toBe(p);
    expect(r.events).toEqual([]);
  });
  it('hang không khai rescue: móc không làm gì', () => {
    const { rescue: _r, ...plain } = DUNGEONS[HANG]!;
    const p = at(ROOM_HRG_LONG_RE, { clearedRooms: ALL_ROOMS, bossDefeated: true }).persistent;
    const r = afterBossDefeated(p, { ...bossRef(), dungeon: plain });
    expect(r).toEqual({ persistent: p, events: [] });
  });
  it('clearRoom phòng boss: room-cleared, boss-defeated rồi npc-rescued, cùng một kết quả; gọi lại không phát', () => {
    const p = at(ROOM_HRG_LONG_RE, { clearedRooms: BEFORE_BOSS }).persistent;
    const r = clearRoom(p, bossRef());
    expect(kinds(r.events)).toEqual(['room-cleared', 'boss-defeated', 'npc-rescued']);
    expect(r.events[2]).toEqual(rescued);
    expect(progressOf(r.persistent, HANG)).toMatchObject({ bossDefeated: true, clearedRooms: ALL_ROOMS });
    expect(r.persistent.flags).toContain(FLAG_NHAN_DUOC_CUU);
    const again = clearRoom(r.persistent, bossRef());
    expect(again).toEqual({ persistent: r.persistent, events: [] });
  });
  it('phòng thường xong: không chạy móc', () => {
    const p = at(ROOM_HRG_CUA_RE, {}).persistent;
    const r = clearRoom(p, roomOf(ROOM_HRG_CUA_RE, DUNGEONS)!);
    expect(kinds(r.events)).toEqual(['room-cleared']);
    expect(r.persistent.flags).not.toContain(FLAG_NHAN_DUOC_CUU);
  });
});

/** Đánh thường địch sống trái nhất tới khi hết trận (boss hạ HP trước để test nhanh). */
function winBoss(s: GameState) {
  let b = start(s, 'hang-me-re');
  const battle = structuredClone(b.session.battle!);
  for (const e of battle.enemies) if (e) e.hp = Math.min(e.hp, 10);
  b = { ...b, session: { ...b.session, battle } };
  for (let i = 0; i < 40; i++) {
    const bt = b.session.battle!;
    const target = livingEnemySlots(bt.enemies)[0]!;
    const commands: RoundPlan['commands'] = {};
    for (const uid of bt.slots) if (uid !== null && bt.fighters[uid]!.hp > 0) commands[uid] = { kind: 'danh-thuong', targetEnemySlot: target };
    const r = ok(b, { kind: 'SubmitRound', plan: { round: bt.round, commands } });
    if (r.state.session.battle === null) return r;
    b = r.state;
  }
  throw new Error('Trận không kết thúc.');
}

describe('T-140 thắng boss qua SubmitRound (đường nối có sẵn tới móc)', () => {
  it('kết quả thắng có cờ cứu và npc-rescued sau boss-defeated, lưu; không đánh lại boss', () => {
    const r = winBoss(at(ROOM_HRG_LONG_RE, { clearedRooms: BEFORE_BOSS }));
    expect(r.persist).toBe(true);
    const k = kinds(r.events);
    expect(k.indexOf('npc-rescued')).toBe(k.indexOf('boss-defeated') + 1);
    expect(r.state.persistent.flags).toContain(FLAG_NHAN_DUOC_CUU);
    expect(reason(r.state, { kind: 'StartEncounter', encounterId: 'hang-me-re' })).toBe('Gai ở đây đã tan.');
  });
});

describe('T-140 bù móc cho bản lưu cũ (backfillBossHooks)', () => {
  const won = (flags: string[] = FLAGS): PersistentState =>
    at(ROOM_HRG_LONG_RE, { clearedRooms: ALL_ROOMS, bossDefeated: true }, flags).persistent;
  it('bossDefeated=true mà thiếu cờ cứu: bù cờ và trả lời cứu', () => {
    const p = won();
    const r = backfillBossHooks(p, DUNGEONS);
    expect(r.persistent.flags).toContain(FLAG_NHAN_DUOC_CUU);
    expect(r.events).toEqual([rescued]);
    expect(progressOf(r.persistent, HANG)).toEqual(progressOf(p, HANG));
  });
  it('idempotent: chạy lại trên kết quả không đổi gì', () => {
    const once = backfillBossHooks(won(), DUNGEONS).persistent;
    const twice = backfillBossHooks(once, DUNGEONS);
    expect(twice.persistent).toBe(once);
    expect(twice.events).toEqual([]);
  });
  it('đã có cờ, chưa thắng boss, chưa vào hang, hang lạ: không làm gì', () => {
    for (const p of [
      won([...FLAGS, FLAG_NHAN_DUOC_CUU]),
      at(ROOM_HRG_LONG_RE, { clearedRooms: BEFORE_BOSS }).persistent,
      at('loi-re', null).persistent,
      { ...won(), dungeons: { 'hang-la': { ...EMPTY, bossDefeated: true } } },
    ]) {
      const r = backfillBossHooks(p, DUNGEONS);
      expect(r.persistent).toBe(p);
      expect(r.events).toEqual([]);
    }
  });
});

describe('T-140 Nhạn ở Trạm Giao Giới', () => {
  const tram = (flags: string[]) => stateWith([cu(), nam(), oc()], { regionId: 'tram-giao-gioi', checkpointId: 'tram-giao-gioi', flags });
  const talk = { kind: 'TalkToNpc', npcId: 'nhan' } as const;
  const spot = () => REGIONS['tram-giao-gioi']!.interactables.find((i) => i.id === 'nhan')!;
  it('chưa cứu: Nhạn không ở trạm (lệnh bị từ chối, không có gợi ý E)', () => {
    expect(reason(tram(FLAGS), talk)).toBe('Không có ai như vậy ở đây.');
    const f = findInteractable(REGIONS['tram-giao-gioi']!, spot(), [], undefined, { flags: FLAGS, pets: [], followerUid: null, followerVisible: false });
    expect(f?.interactable.id).not.toBe('nhan');
  });
  it('đã cứu: gợi ý E, lần đầu nói lời mới và đặt cờ đã gặp (lưu), lần sau lời lặp (không lưu)', () => {
    const flags = [...FLAGS, FLAG_NHAN_DUOC_CUU];
    const f = findInteractable(REGIONS['tram-giao-gioi']!, spot(), [], undefined, { flags, pets: [], followerUid: null, followerVisible: false });
    expect(f).toMatchObject({ interactable: { id: 'nhan' }, hint: 'E · Nói chuyện' });
    const first = ok(tram(flags), talk);
    expect(first.persist).toBe(true);
    expect(first.events).toEqual([{ kind: 'npc-talked', npcId: 'nhan', lines: NPCS.nhan!.firstLines }]);
    expect(first.state.persistent.flags).toEqual([...flags, FLAG_GAP_NHAN_O_TRAM]);
    expect(NPCS.nhan!.firstLines.join(' ')).toContain('Biển Treo');
    const again = ok(first.state, talk);
    expect(again.persist).toBe(false);
    expect(again.events).toEqual([{ kind: 'npc-talked', npcId: 'nhan', lines: NPCS.nhan!.repeatLines }]);
    expect(again.state).toEqual(first.state);
  });
  it('Diệp: sau khi cứu Nhạn có lời mới; trước đó giữ lời cũ', () => {
    const diep = { kind: 'TalkToNpc', npcId: 'diep' } as const;
    const before = ok(tram(FLAGS), diep);
    expect(before.events).toEqual([{ kind: 'npc-talked', npcId: 'diep', lines: REPEAT_D03_LINES }]);
    const after = ok(tram([...FLAGS, FLAG_NHAN_DUOC_CUU]), diep);
    expect(after.persist).toBe(false);
    expect(after.events).toEqual([{ kind: 'npc-talked', npcId: 'diep', lines: DIEP_AFTER_RESCUE_LINES }]);
    expect(DIEP_AFTER_RESCUE_LINES.join(' ')).toContain('Nhạn');
  });
});
