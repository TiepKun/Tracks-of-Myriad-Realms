import { describe, expect, it } from 'vitest';
import {
  DOOR_LOCKED_TEXT, DUNGEON_HANG_RE_GAI, ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_LONG_RE, ROOM_HRG_THEM_RE,
} from '../../src/core/data/dungeons';
import { FLAG_BAC_THEM_RE, FLAG_CHI_CONG_XONG } from '../../src/core/data/flags';
import { REGIONS } from '../../src/core/data/regions';
import type { DungeonProgress, PetInstance } from '../../src/core/state/types';
import { commandFor, encounterIdAt, findInteractable } from '../../src/game/interact';
import type { FieldCtx } from '../../src/game/interact';
import { endNote } from '../../src/ui/battle-model';
import { brazierModel } from '../../src/ui/BrazierScreen';
import { stateWith } from '../helpers/t039';

// T-137: gợi ý E và lời kết trận trong hang (tầng game/ui, thuần).

const EMPTY: DungeonProgress = { clearedRooms: [], activeBrazier: null, litBraziers: [], bossDefeated: false };
const ctx = (flags: string[], prog: Partial<DungeonProgress> = {}, over: Partial<FieldCtx> = {}): FieldCtx => ({
  flags, pets: [] as PetInstance[], followerUid: null, followerVisible: false,
  dungeons: { [DUNGEON_HANG_RE_GAI]: { ...EMPTY, ...prog } }, ...over,
});
const near = (regionId: string, id: string, c: FieldCtx) => {
  const r = REGIONS[regionId]!;
  const i = r.interactables.find((x) => x.id === id)!;
  return findInteractable(r, { x: i.x, z: i.z }, [], undefined, c);
};

describe('T-137 gợi ý trong hang', () => {
  it('Khe Gai: chưa có cờ kết demo thì chỉ hiện lời chặn; có cờ thì mời vào hang', () => {
    expect(near('loi-re', 'khe-gai', ctx([]))?.hint).toBe('Gai tím chặn khe. Có tiếng ai đó vọng ra…');
    expect(near('loi-re', 'khe-gai', ctx([FLAG_CHI_CONG_XONG]))?.hint).toBe('E · Vào Hang Rễ Gai');
  });
  it('cửa đi tiếp còn khóa thì nhắc phá gai; phòng xong thì mời đi tiếp; cửa lùi luôn mời', () => {
    expect(near(ROOM_HRG_CUA_RE, 'cua-hrg-2', ctx([]))?.hint).toBe(DOOR_LOCKED_TEXT);
    expect(near(ROOM_HRG_CUA_RE, 'cua-hrg-2', ctx([], { clearedRooms: [ROOM_HRG_CUA_RE] }))?.hint).toBe('E · Đi tới Lõi Gai');
    expect(near(ROOM_HRG_LOI_GAI, 'cua-ve-hrg-1', ctx([]))?.hint).toBe('E · Đi tới Cửa Rễ');
    expect(near(ROOM_HRG_CUA_RE, 'ra-loi-re', ctx([]))?.hint).toBe('E · Đi tới Lối Rễ');
    // E không gửi lệnh khi cổng đang hiện lời chặn.
    const r1 = REGIONS[ROOM_HRG_CUA_RE]!;
    const door = r1.interactables.find((i) => i.id === 'cua-hrg-2')!;
    expect(commandFor(door, ctx([]), { region: r1 })).toBeNull();
    expect(commandFor(door, ctx([], { clearedRooms: [ROOM_HRG_CUA_RE] }), { region: r1 })).toEqual({ kind: 'UseGate', gateId: 'cua-hrg-2' });
    const loi = REGIONS['loi-re']!;
    const khe = loi.interactables.find((i) => i.id === 'khe-gai')!;
    expect(commandFor(khe, ctx([]), { region: loi })).toBeNull();
    expect(commandFor(khe, ctx([FLAG_CHI_CONG_XONG]), { region: loi })).toEqual({ kind: 'UseGate', gateId: 'khe-gai' });
  });
  it('điểm gặp đã xong không còn gợi ý; chưa xong thì mời tiếp cận', () => {
    expect(near(ROOM_HRG_CUA_RE, 'gap-hang-cua-re', ctx([]))?.hint).toBe('E · Tiếp cận');
    expect(near(ROOM_HRG_CUA_RE, 'gap-hang-cua-re', ctx([], { clearedRooms: [ROOM_HRG_CUA_RE] }))?.interactable.id).not.toBe('gap-hang-cua-re');
    expect(near(ROOM_HRG_LONG_RE, 'gap-hang-me-re', ctx([], { clearedRooms: [ROOM_HRG_LONG_RE] }))).toBeNull();
  });
  it('Đài Lửa Tinh: chưa thắp thì mời thắp, đã thắp thì mở Đài; E không gửi lệnh (main mở menu)', () => {
    expect(near(ROOM_HRG_LOI_GAI, 'dai-lua-tinh-1', ctx([]))?.hint).toBe('E · Thắp Đài Lửa Tinh');
    const lit = near(ROOM_HRG_LOI_GAI, 'dai-lua-tinh-1', ctx([], { litBraziers: [ROOM_HRG_LOI_GAI] }))!;
    expect(lit.hint).toBe('E · Đài Lửa Tinh');
    expect(commandFor(lit.interactable)).toBeNull();
  });
  it('Gờ Đá Thềm Rễ: nhãn như Gờ Đá Bãi Đá; Hạt Mưa trên gờ mời nhặt khi đứng trên gờ', () => {
    const oc: PetInstance = { uid: 'pet:oc-1', speciesId: 'oc-bac-thang', level: 1, hp: 38, bond: 0, isLoan: false };
    const base = ctx(['d03-ve-tram']);
    expect(near(ROOM_HRG_THEM_RE, 'go-them-re', base)?.hint).toBe('Gờ đá cao. Ốc Bậc Thang có thể dựng bậc.');
    const withOc = ctx(['d03-ve-tram'], {}, { pets: [oc], followerUid: oc.uid, followerVisible: true });
    expect(near(ROOM_HRG_THEM_RE, 'go-them-re', withOc)?.hint).toBe('E · Dựng Bậc');
    const done = ctx(['d03-ve-tram', FLAG_BAC_THEM_RE], {}, { pets: [oc], followerUid: oc.uid, followerVisible: true });
    expect(near(ROOM_HRG_THEM_RE, 'go-them-re', done)?.hint).toBe('Gờ Đá (bậc đã dựng)');
    const r = REGIONS[ROOM_HRG_THEM_RE]!;
    expect(findInteractable(r, { x: 19, z: 8.8 }, [], undefined, done)?.hint).toBe('E · Nhặt Hạt Mưa');
    expect(findInteractable(r, { x: 19, z: 8.8 }, ['them-re-hat-mua'], undefined, done)?.hint).toBe('E · Xem lại dấu');
  });
});

describe('T-137 vật neo → điểm gặp', () => {
  it('trận hang có id khác vật neo; trận M1–M5 trùng id', () => {
    expect(encounterIdAt(REGIONS[ROOM_HRG_CUA_RE]!, 'gap-hang-cua-re')).toBe('hang-cua-re');
    expect(encounterIdAt(REGIONS[ROOM_HRG_LONG_RE]!, 'gap-hang-me-re')).toBe('hang-me-re');
    expect(encounterIdAt(REGIONS['loi-re']!, 'gap-nam-o')).toBe('gap-nam-o');
    expect(encounterIdAt(REGIONS['bai-da-chi-phuong']!, 'gap-cu-la-ban')).toBe('gap-cu-la-ban');
  });
});

describe('T-137 lời kết trận và menu Đài', () => {
  it('thua trong hang: về Đài hoặc về phòng 1; thua ngoài hang giữ lời cũ', () => {
    expect(endNote([{ kind: 'region-entered', regionId: ROOM_HRG_LOI_GAI, spawnId: 'dai' }]).lose).toEqual({
      text: 'Cả đội đã gục. Bạn được đưa về Đài Lửa Tinh ở Lõi Gai, đội đã hồi phục.', button: 'Về Đài Lửa Tinh (Enter)',
    });
    expect(endNote([{ kind: 'region-entered', regionId: ROOM_HRG_CUA_RE, spawnId: 'vao' }]).lose.button).toBe('Về Cửa Rễ (Enter)');
    expect(endNote([{ kind: 'region-entered', regionId: 'tram-giao-gioi', spawnId: 'bat-dau' }]).lose).toEqual({
      text: 'Cả đội đã gục. Bạn được đưa về Trạm Giao Giới, đội đã hồi phục.', button: 'Về Trạm (Enter)',
    });
  });
  it('thắng trận Nhiễm Gai: gai tan, loài chạy về rừng, cửa gai mở; boss không báo cửa', () => {
    const won = endNote([
      { kind: 'gai-tan', encounterId: 'hang-hanh-lang', speciesIds: ['bo-den', 'nam-o'] },
      { kind: 'room-cleared', dungeonId: DUNGEON_HANG_RE_GAI, roomId: 'hrg-3-hanh-lang-gai' },
    ]);
    expect(won.winExtra).toBe('Gai tan, Bọ Đèn và Nấm Ô chạy về rừng. Cửa gai đã mở.');
    expect(endNote([{ kind: 'room-cleared', dungeonId: DUNGEON_HANG_RE_GAI, roomId: ROOM_HRG_LONG_RE }]).winExtra).toBe('');
    expect(endNote([]).winExtra).toBe('');
  });
  it('brazierModel đọc Đài của phòng hiện tại', () => {
    const s = stateWith([], { regionId: ROOM_HRG_LOI_GAI, dungeons: { [DUNGEON_HANG_RE_GAI]: { ...EMPTY, litBraziers: [ROOM_HRG_LOI_GAI] } } });
    expect(brazierModel(s)).toEqual({ lit: true, roomName: 'Lõi Gai', exitName: 'Hang Rễ Gai' });
    expect(brazierModel({ ...s, persistent: { ...s.persistent, dungeons: {} } }).lit).toBe(false);
  });
});
