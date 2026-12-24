import { describe, expect, it } from 'vitest';
import { DUNGEON_HANG_RE_GAI, ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI } from '../../src/core/data/dungeons';
import { HRG_CUA_RE, HRG_LOI_GAI, HRG_THEM_RE } from '../../src/core/data/regions/hang-re-gai';
import type { DungeonProgress } from '../../src/core/state/types';
import { roomStateOf } from '../../src/game/room-state';

// T-153. Trạng thái phòng cho cảnh pixel 2D suy từ trạng thái bền (cùng nguồn với cảnh 3D).

const prog = (p: Partial<DungeonProgress>): Record<string, DungeonProgress> => ({
  [DUNGEON_HANG_RE_GAI]: { clearedRooms: [], activeBrazier: null, litBraziers: [], bossDefeated: false, ...p },
});

describe('roomStateOf', () => {
  it('chưa vào hang: cửa đi tiếp khóa, chưa thắng trận, Đài chưa thắp', () => {
    expect(roomStateOf(HRG_LOI_GAI, { dungeons: {}, flags: [] })).toEqual({
      lockedGates: ['cua-hrg-3'], clearedEncounters: [], litBraziers: [], flags: [], claimedClues: [],
    });
  });
  it('phòng xong: cửa mở, điểm gặp đã thắng; Đài thắp theo litBraziers (id phòng) thành id vật brazier', () => {
    const s = roomStateOf(HRG_LOI_GAI, { dungeons: prog({ clearedRooms: [ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI], litBraziers: [ROOM_HRG_LOI_GAI] }), flags: ['co'] });
    expect(s).toEqual({ lockedGates: [], clearedEncounters: ['gap-hang-loi-gai'], litBraziers: ['dai-lua-tinh-1'], flags: ['co'], claimedClues: [] });
  });
  it('Đài của phòng khác đã thắp không làm sáng Đài phòng này; phòng không có trận không bao giờ khóa', () => {
    expect(roomStateOf(HRG_THEM_RE, { dungeons: prog({ litBraziers: [ROOM_HRG_LOI_GAI] }), flags: [] })).toEqual({
      lockedGates: [], clearedEncounters: [], litBraziers: [], flags: [], claimedClues: [],
    });
    expect(roomStateOf(HRG_CUA_RE, { dungeons: {}, flags: [] }).litBraziers).toEqual([]);
  });
  it('manh mối đã nhận phần thưởng (Hạt Mưa trên gờ Thềm Rễ): theo claimedRewardIds qua CLUE_REWARDS', () => {
    const base = { dungeons: {}, flags: ['bac:hrg-them-re'] };
    expect(roomStateOf(HRG_THEM_RE, base).claimedClues).toEqual([]);
    expect(roomStateOf(HRG_THEM_RE, { ...base, claimedRewardIds: [] }).claimedClues).toEqual([]);
    expect(roomStateOf(HRG_THEM_RE, { ...base, claimedRewardIds: ['them-re-hat-mua'] }).claimedClues).toEqual(['hat-them-re']);
    // Phần thưởng của manh mối vùng khác không tính cho phòng này.
    expect(roomStateOf(HRG_THEM_RE, { ...base, claimedRewardIds: ['go-da-hat-mua'] }).claimedClues).toEqual([]);
  });
});
