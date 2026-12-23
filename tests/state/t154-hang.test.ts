import { describe, expect, it } from 'vitest';
import {
  DUNGEON_HANG_RE_GAI, ROOM_HRG_CUA_RE, ROOM_HRG_HANH_LANG, ROOM_HRG_LONG_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_THEM_RE,
} from '../../src/core/data/dungeons';
import { FLAG_CHI_CONG_XONG, FLAG_VAO_HANG_RE_GAI } from '../../src/core/data/flags';
import { GAME_DATA } from '../../src/core/data/game-data';
import { REGIONS } from '../../src/core/data/regions';
import { loadGame } from '../../src/core/save/load';
import { serialize, toSave } from '../../src/core/save/serialize';
import { SAVE_KEY } from '../../src/core/save/types';
import { doorLocked, dungeonRegionView } from '../../src/core/state/dungeon';
import type { DungeonProgress, GameState, PetInstance } from '../../src/core/state/types';
import { MemoryStore } from '../helpers/memory-store';
import { ok, reason, stateWith } from '../helpers/t039';

// T-154 (duyệt T-137): phòng không có trận (Thềm Rễ) không bao giờ kẹt cửa đi tiếp, kể cả khi tiến trình hang mất
// (bản lưu hỏng `dungeons`) mà `regionId` vẫn ở trong phòng. Phòng có trận thì giữ luật cũ.

const FLAGS = ['nhan-bo-den', 'd03-ve-tram', 'tamed:nam-1', 'tamed:cu-1', 'tamed:oc-1', 'mo-luong-mua', FLAG_CHI_CONG_XONG, FLAG_VAO_HANG_RE_GAI];
const PETS: PetInstance[] = [
  { uid: 'pet:cu-1', speciesId: 'cu-la-ban', level: 1, hp: 36, bond: 0, isLoan: false },
  { uid: 'pet:nam-1', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false },
  { uid: 'pet:oc-1', speciesId: 'oc-bac-thang', level: 1, hp: 38, bond: 0, isLoan: false },
];
const EMPTY: DungeonProgress = { clearedRooms: [], activeBrazier: null, litBraziers: [], bossDefeated: false };
const at = (regionId: string, dungeons: GameState['persistent']['dungeons'] = {}): GameState =>
  stateWith(PETS, { regionId, checkpointId: regionId, flags: FLAGS, dungeons });
const gate = (gateId: string) => ({ kind: 'UseGate', gateId }) as const;

/** Nạp bản lưu V2 thô qua đúng đường của game (migrate + validateSave). `dungeons` có thể là dữ liệu xấu. */
function loadRaw(s: GameState, dungeons: unknown): GameState {
  const raw = JSON.parse(serialize(toSave(s, '2026-12-23T00:00:00.000Z'))) as Record<string, unknown>;
  raw.dungeons = dungeons;
  const r = loadGame(new MemoryStore({ [SAVE_KEY]: JSON.stringify(raw) }));
  if (r.kind !== 'da-nap') throw new Error(`Không nạp được: ${JSON.stringify(r)}`);
  return r.state;
}

describe('T-154 phòng không có trận không kẹt cửa', () => {
  it('Thềm Rễ: tiến trình hang rỗng thì cửa sang Lòng Rễ vẫn mở (suy từ dữ liệu phòng, không từ bản lưu)', () => {
    const p = at(ROOM_HRG_THEM_RE).persistent;
    expect(doorLocked(p, ROOM_HRG_THEM_RE, ROOM_HRG_LONG_RE, GAME_DATA.dungeons)).toBe(false);
    expect(dungeonRegionView(REGIONS[ROOM_HRG_THEM_RE]!, p, GAME_DATA).lockedGates).toEqual([]);
    expect(ok(at(ROOM_HRG_THEM_RE), gate('cua-hrg-5')).state.persistent.regionId).toBe(ROOM_HRG_LONG_RE);
  });

  it('bản lưu đứng ở Thềm Rễ mà "dungeons" sai kiểu: nạp được (báo sửa), đi tiếp sang Lòng Rễ được', () => {
    const loaded = loadRaw(at(ROOM_HRG_THEM_RE), 'xau');
    expect(loaded.persistent.regionId).toBe(ROOM_HRG_THEM_RE);
    expect(loaded.persistent.dungeons).toEqual({});
    const r = ok(loaded, gate('cua-hrg-5'));
    expect(r.state.persistent.regionId).toBe(ROOM_HRG_LONG_RE);
  });

  it('phòng có trận chặn cửa vẫn khóa tới khi xong (luật cũ không đổi)', () => {
    for (const [room, door] of [[ROOM_HRG_CUA_RE, 'cua-hrg-2'], [ROOM_HRG_LOI_GAI, 'cua-hrg-3'], [ROOM_HRG_HANH_LANG, 'cua-hrg-4']] as const) {
      expect(reason(at(room, { [DUNGEON_HANG_RE_GAI]: EMPTY }), gate(door))).toContain('Cửa gai');
      const done = at(room, { [DUNGEON_HANG_RE_GAI]: { ...EMPTY, clearedRooms: [room] } });
      expect(ok(done, gate(door)).state.persistent.regionId).not.toBe(room);
    }
  });

  it('phòng boss đã xong mà bossDefeated=false (bản lưu hỏng): nạp xong thì bossDefeated=true, trận boss không mở lại', () => {
    const all = [ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_HANH_LANG, ROOM_HRG_THEM_RE, ROOM_HRG_LONG_RE];
    const loaded = loadRaw(at(ROOM_HRG_LONG_RE), { [DUNGEON_HANG_RE_GAI]: { ...EMPTY, clearedRooms: all, bossDefeated: false } });
    expect(loaded.persistent.dungeons[DUNGEON_HANG_RE_GAI]).toMatchObject({ clearedRooms: all, bossDefeated: true });
    expect(reason(loaded, { kind: 'StartEncounter', encounterId: 'hang-me-re' })).toBe('Gai ở đây đã tan.');
  });
});
