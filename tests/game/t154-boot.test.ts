import { describe, expect, it } from 'vitest';
import {
  DUNGEON_HANG_RE_GAI, ROOM_HRG_CUA_RE, ROOM_HRG_HANH_LANG, ROOM_HRG_LONG_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_THEM_RE,
  SPAWN_DAI, SPAWN_VAO,
} from '../../src/core/data/dungeons';
import { FLAG_CHI_CONG_XONG, FLAG_VAO_HANG_RE_GAI } from '../../src/core/data/flags';
import { REGIONS } from '../../src/core/data/regions';
import { loadGame } from '../../src/core/save/load';
import { serialize, toSave } from '../../src/core/save/serialize';
import { SAVE_KEY } from '../../src/core/save/types';
import type { DungeonProgress, GameState, PetInstance } from '../../src/core/state/types';
import { planBoot } from '../../src/game/boot';
import { commandFor, findInteractable } from '../../src/game/interact';
import { planRecovery } from '../../src/game/recovery';
import { MemoryStore } from '../helpers/memory-store';
import { stateWith } from '../helpers/t039';

// T-154 (duyệt T-137): planBoot và planRecovery với bản lưu đứng trong phòng hang (đi qua loadGame thật). Đài của
// phòng đang kích hoạt thì xuất hiện cạnh Đài (`dai`), còn lại cửa vào phòng (`vao`).

const FLAGS = ['nhan-bo-den', 'd03-ve-tram', 'tamed:nam-1', 'tamed:cu-1', 'mo-luong-mua', FLAG_CHI_CONG_XONG, FLAG_VAO_HANG_RE_GAI];
const PETS: PetInstance[] = [
  { uid: 'pet:cu-1', speciesId: 'cu-la-ban', level: 1, hp: 30, bond: 0, isLoan: false },
  { uid: 'pet:nam-1', speciesId: 'nam-o', level: 2, hp: 20, bond: 1, isLoan: false },
];
const EMPTY: DungeonProgress = { clearedRooms: [], activeBrazier: null, litBraziers: [], bossDefeated: false };

function saved(regionId: string, prog: Partial<DungeonProgress> | null): MemoryStore {
  const dungeons = prog === null ? {} : { [DUNGEON_HANG_RE_GAI]: { ...EMPTY, ...prog } };
  const s: GameState = stateWith(PETS, { regionId, checkpointId: regionId, flags: FLAGS, dungeons });
  return new MemoryStore({ [SAVE_KEY]: serialize(toSave(s, '2026-12-23T00:00:00.000Z')) });
}

const LIT_2 = { clearedRooms: [ROOM_HRG_CUA_RE], litBraziers: [ROOM_HRG_LOI_GAI], activeBrazier: ROOM_HRG_LOI_GAI };
const LIT_4 = {
  clearedRooms: [ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI, ROOM_HRG_HANH_LANG, ROOM_HRG_THEM_RE],
  litBraziers: [ROOM_HRG_LOI_GAI, ROOM_HRG_THEM_RE], activeBrazier: ROOM_HRG_THEM_RE,
};

describe('T-154 planBoot trong phòng hang', () => {
  it.each([
    ['Lõi Gai, Đài phòng này kích hoạt', ROOM_HRG_LOI_GAI, LIT_2, SPAWN_DAI],
    ['Thềm Rễ, Đài phòng này kích hoạt', ROOM_HRG_THEM_RE, LIT_4, SPAWN_DAI],
    ['Thềm Rễ, Đài đang kích hoạt ở Lõi Gai', ROOM_HRG_THEM_RE, { ...LIT_4, activeBrazier: ROOM_HRG_LOI_GAI }, SPAWN_VAO],
    ['Hành Lang Gai (không có Đài)', ROOM_HRG_HANH_LANG, LIT_2, SPAWN_VAO],
    ['Lòng Rễ (không có Đài)', ROOM_HRG_LONG_RE, LIT_4, SPAWN_VAO],
    ['Lõi Gai, Đài đã thắp nhưng chưa kích hoạt (null)', ROOM_HRG_LOI_GAI, { ...LIT_2, activeBrazier: null }, SPAWN_VAO],
  ] as const)('%s → spawn %s', (_name, regionId, prog, spawnId) => {
    const r = loadGame(saved(regionId, prog));
    expect(r.kind).toBe('da-nap');
    if (r.kind !== 'da-nap') return;
    expect(r.repaired).toEqual([]);
    const plan = planBoot(r);
    expect(plan).toEqual({ screen: 'play', state: r.state, regionId, spawnId });
    expect(REGIONS[regionId]!.spawns[spawnId]).toBeDefined();
  });

  it('bản lưu ở Thềm Rễ mà tiến trình hang hỏng: vào cửa phòng, kèm toast sửa lỗi', () => {
    const store = saved(ROOM_HRG_THEM_RE, null);
    const raw = JSON.parse(store.read(SAVE_KEY)!) as Record<string, unknown>;
    store.write(SAVE_KEY, JSON.stringify({ ...raw, dungeons: 'xau' }));
    const r = loadGame(store);
    if (r.kind !== 'da-nap') throw new Error(r.kind);
    expect(planBoot(r)).toMatchObject({ screen: 'play', regionId: ROOM_HRG_THEM_RE, spawnId: SPAWN_VAO, toast: 'Đã sửa 1 lỗi nhỏ trong bản lưu' });
    // Không kẹt: gợi ý và lệnh ở cửa Lòng Rễ là đi tiếp, không phải lời "cửa gai còn đóng".
    const region = REGIONS[ROOM_HRG_THEM_RE]!;
    const door = region.interactables.find((i) => i.id === 'cua-hrg-5')!;
    const p = r.state.persistent;
    const fctx = { flags: p.flags, pets: p.pets, followerUid: p.followerUid, followerVisible: p.followerVisible, dungeons: p.dungeons };
    expect(findInteractable(region, { x: door.x, z: door.z }, [], undefined, fctx)?.hint).toBe('E · Đi tới Lòng Rễ');
    expect(commandFor(door, fctx, { region })).toEqual({ kind: 'UseGate', gateId: 'cua-hrg-5' });
  });
});

describe('T-154 planRecovery trong phòng hang', () => {
  const loaded = (regionId: string, prog: Partial<DungeonProgress>): GameState => {
    const r = loadGame(saved(regionId, prog));
    if (r.kind !== 'da-nap') throw new Error(r.kind);
    return r.state;
  };
  it('chưa nạp vùng: nạp lại phòng hang, cạnh Đài khi Đài phòng này đang kích hoạt', () => {
    const ui = { regionLoaded: false, heroSelectOpen: false };
    expect(planRecovery(loaded(ROOM_HRG_LOI_GAI, LIT_2), ui)).toEqual({ kind: 'load-region', regionId: ROOM_HRG_LOI_GAI, spawnId: SPAWN_DAI });
    expect(planRecovery(loaded(ROOM_HRG_THEM_RE, LIT_4), ui)).toEqual({ kind: 'load-region', regionId: ROOM_HRG_THEM_RE, spawnId: SPAWN_DAI });
    expect(planRecovery(loaded(ROOM_HRG_HANH_LANG, LIT_2), ui)).toEqual({ kind: 'load-region', regionId: ROOM_HRG_HANH_LANG, spawnId: SPAWN_VAO });
  });
  it('vùng đã nạp: không làm gì', () => {
    expect(planRecovery(loaded(ROOM_HRG_LOI_GAI, LIT_2), { regionLoaded: true, heroSelectOpen: false })).toEqual({ kind: 'none' });
  });
});
