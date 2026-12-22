import type { DungeonDef, RoomDef } from '../data/dungeons';
import { DOOR_LOCKED_TEXT, SPAWN_DAI, SPAWN_VAO } from '../data/dungeons';
import type { GameData } from '../data/game-data';
import { REGIONS } from '../data/regions';
import type { DungeonId, RegionId } from '../ids';
import { getOwn } from '../util/record';
import type { RegionDef } from '../world/region';
import { healAll } from './care';
import { busyReason } from './encounter';
import type {
  CommandResult, DungeonProgress, GameEvent, GameState, LeaveDungeonCommand, PersistentState, UseBrazierCommand,
} from './types';

// T-137. Luật hang (M6 §1, §2, §4): phòng đi tuyến tính, cửa đi tiếp mở khi phòng hiện tại xong, Đài Lửa Tinh,
// thua về Đài gần nhất, lần đầu vào hang. Thuần, không engine. Tiến trình ghi ở `PersistentState.dungeons` (bản lưu V2).
// Khoảng cách tới Đài do tầng game kiểm trước khi gửi lệnh, như các vật tương tác khác.

const fail = (reason: string): CommandResult => ({ ok: false, reason });

type Dungeons = GameData['dungeons'];

/** Một phòng trong hang, kèm hang chứa nó và thứ tự (0 = phòng 1). */
export interface RoomRef {
  dungeon: DungeonDef;
  room: RoomDef;
  index: number;
}

/** Vùng `regionId` có phải một phòng hang không (id vùng = id phòng). */
export function roomOf(regionId: RegionId, dungeons: Dungeons): RoomRef | undefined {
  for (const dungeon of Object.values(dungeons)) {
    const index = dungeon.rooms.findIndex((r) => r.id === regionId);
    if (index >= 0) return { dungeon, room: dungeon.rooms[index]!, index };
  }
  return undefined;
}

const EMPTY: DungeonProgress = { clearedRooms: [], activeBrazier: null, litBraziers: [], bossDefeated: false };

/** Tiến trình của hang (bản sao). Hang chưa vào thì là tiến trình rỗng. */
export function progressOf(p: Pick<PersistentState, 'dungeons'>, dungeonId: DungeonId): DungeonProgress {
  const d = getOwn(p.dungeons, dungeonId) ?? EMPTY;
  return { clearedRooms: [...d.clearedRooms], activeBrazier: d.activeBrazier, litBraziers: [...d.litBraziers], bossDefeated: d.bossDefeated };
}

function withProgress(p: PersistentState, dungeonId: DungeonId, prog: DungeonProgress): PersistentState {
  const dungeons: PersistentState['dungeons'] = { ...p.dungeons };
  Object.defineProperty(dungeons, dungeonId, { value: prog, writable: true, enumerable: true, configurable: true });
  return { ...p, dungeons };
}

export function isRoomCleared(p: Pick<PersistentState, 'dungeons'>, ref: RoomRef): boolean {
  return progressOf(p, ref.dungeon.id).clearedRooms.includes(ref.room.id);
}

/**
 * Cửa từ `fromRegionId` sang `toRegionId` là cửa đi tiếp (phòng i → phòng i + 1) mà phòng hiện tại chưa xong.
 * Phòng không có trận chặn cửa (Thềm Rễ) không bao giờ khóa: suy từ dữ liệu phòng, không phụ thuộc bản lưu, nên tiến
 * trình hang mất hay lệch (bản lưu hỏng) cũng không kẹt người chơi trong phòng đó (T-154).
 */
export function doorLocked(p: Pick<PersistentState, 'dungeons'>, fromRegionId: RegionId, toRegionId: RegionId, dungeons: Dungeons): boolean {
  const from = roomOf(fromRegionId, dungeons);
  if (!from || from.room.encounterId === undefined) return false;
  const next = from.dungeon.rooms[from.index + 1];
  return next !== undefined && next.id === toRegionId && !isRoomCleared(p, from);
}

/** Lý do cửa đi tiếp còn khóa, hoặc null. Dùng chung cho `UseGate` và gợi ý ở tầng game. */
export function doorLockedReason(p: Pick<PersistentState, 'dungeons'>, fromRegionId: RegionId, toRegionId: RegionId, dungeons: Dungeons): string | null {
  return doorLocked(p, fromRegionId, toRegionId, dungeons) ? DOOR_LOCKED_TEXT : null;
}

/**
 * Đánh dấu phòng xong (một lần). Phòng boss thì đặt `bossDefeated` và gọi móc sau boss.
 * Không đổi gì khi phòng đã xong.
 */
export function clearRoom(p: PersistentState, ref: RoomRef): { persistent: PersistentState; events: GameEvent[] } {
  const prog = progressOf(p, ref.dungeon.id);
  if (prog.clearedRooms.includes(ref.room.id)) return { persistent: p, events: [] };
  prog.clearedRooms.push(ref.room.id);
  const events: GameEvent[] = [{ kind: 'room-cleared', dungeonId: ref.dungeon.id, roomId: ref.room.id }];
  let next = p;
  if (ref.room.id === ref.dungeon.bossRoomId && !prog.bossDefeated) {
    prog.bossDefeated = true;
    events.push({ kind: 'boss-defeated', dungeonId: ref.dungeon.id, roomId: ref.room.id });
    next = withProgress(next, ref.dungeon.id, prog);
    const after = afterBossDefeated(next, ref);
    return { persistent: after.persistent, events: [...events, ...after.events] };
  }
  return { persistent: withProgress(next, ref.dungeon.id, prog), events };
}

/**
 * Móc sau khi thắng boss của hang (M6 §5). T-140 đặt cờ `nhan-duoc-cuu` và lời Nhạn ở đây, trong cùng kết quả với
 * `bossDefeated`. Hiện chưa làm gì.
 */
export function afterBossDefeated(p: PersistentState, _ref: RoomRef): { persistent: PersistentState; events: GameEvent[] } {
  return { persistent: p, events: [] };
}

/**
 * Bước vào phòng `toRegionId` qua cổng (đã đổi `regionId`). Lần đầu vào hang: đặt cờ vào hang và trả lời Nhà Chinh Phục.
 * Hang chưa có tiến trình thì tạo rỗng. Phòng không có trận thì xong ngay khi bước vào.
 */
export function enterRoom(p: PersistentState, toRegionId: RegionId, dungeons: Dungeons): { persistent: PersistentState; events: GameEvent[] } {
  const ref = roomOf(toRegionId, dungeons);
  if (!ref) return { persistent: p, events: [] };
  const events: GameEvent[] = [];
  let next = p;
  const flag = ref.dungeon.enterFlag;
  if (flag !== undefined && !next.flags.includes(flag)) {
    next = { ...next, flags: [...next.flags, flag] };
    events.push({ kind: 'dungeon-entered', dungeonId: ref.dungeon.id, roomId: ref.room.id, lines: [...(ref.dungeon.firstEntryLines ?? [])] });
  }
  if (!Object.hasOwn(next.dungeons, ref.dungeon.id)) next = withProgress(next, ref.dungeon.id, progressOf(next, ref.dungeon.id));
  if (ref.room.encounterId === undefined) {
    const cleared = clearRoom(next, ref);
    next = cleared.persistent;
    events.push(...cleared.events);
  }
  return { persistent: next, events };
}

/** Điểm hồi sinh khi thua trong hang (M6 §4): Đài đang kích hoạt, chưa có thì cửa phòng 1. */
export function respawnPoint(p: Pick<PersistentState, 'dungeons'>, dungeon: DungeonDef): { regionId: RegionId; spawnId: string } {
  const active = progressOf(p, dungeon.id).activeBrazier;
  const room = active !== null ? dungeon.rooms.find((r) => r.id === active && r.brazier) : undefined;
  if (room) return { regionId: room.id, spawnId: SPAWN_DAI };
  return { regionId: dungeon.rooms[0]!.id, spawnId: SPAWN_VAO };
}

/** Phòng hiện tại có Đài và Đài (vật `brazier`) của vùng. */
function brazierHere(p: PersistentState, data: GameData): { ref: RoomRef; region: RegionDef } | string {
  const ref = roomOf(p.regionId, data.dungeons);
  const region = getOwn(REGIONS, p.regionId);
  if (!ref || !region || !ref.room.brazier) return 'Không có Đài Lửa Tinh ở đây.';
  return { ref, region };
}

/** Đài Lửa Tinh (M6 §4): hồi đầy cả đội, đặt điểm hồi sinh về Đài này, lưu. Dùng lại được (hồi và lưu lần nữa). */
export function useBrazier(state: GameState, cmd: UseBrazierCommand, data: GameData): CommandResult {
  const p = state.persistent;
  if (!p.hero) return fail('Hãy chọn Nhà Chinh Phục trước.');
  const busy = busyReason(state);
  if (busy) return fail(busy);
  const here = brazierHere(p, data);
  if (typeof here === 'string') return fail(here);
  const ok = typeof cmd.brazierId === 'string' && here.region.interactables.some((i) => i.id === cmd.brazierId && i.kind === 'brazier');
  if (!ok) return fail('Không có Đài Lửa Tinh này ở đây.');
  const { dungeon, room } = here.ref;
  const prog = progressOf(p, dungeon.id);
  const first = !prog.litBraziers.includes(room.id);
  if (first) prog.litBraziers.push(room.id);
  prog.activeBrazier = room.id;
  const persistent = healAll(withProgress({ ...p, checkpointId: p.regionId }, dungeon.id, prog), data);
  return {
    ok: true,
    persist: true,
    events: [{ kind: 'brazier-used', dungeonId: dungeon.id, roomId: room.id, first }, { kind: 'party-healed' }],
    state: { ...state, persistent },
  };
}

/** "Về cửa hang" (M6 §1, §4): chỉ ở phòng có Đài đã thắp; ra lối vào ngoài hang (Khe Gai ở Lối Rễ). */
export function leaveDungeon(state: GameState, _cmd: LeaveDungeonCommand, data: GameData): CommandResult {
  const p = state.persistent;
  if (!p.hero) return fail('Hãy chọn Nhà Chinh Phục trước.');
  const busy = busyReason(state);
  if (busy) return fail(busy);
  const here = brazierHere(p, data);
  if (typeof here === 'string') return fail(here);
  const { dungeon, room } = here.ref;
  if (!progressOf(p, dungeon.id).litBraziers.includes(room.id)) return fail('Hãy thắp Đài Lửa Tinh này trước.');
  const exit = dungeon.entrance;
  const dest = exit ? getOwn(REGIONS, exit.regionId) : undefined;
  const spawn = exit && dest ? getOwn(dest.spawns, exit.spawnId) : undefined;
  if (!exit || !spawn) return fail('Hang này chưa có lối ra.');
  return {
    ok: true,
    persist: true,
    events: [{ kind: 'region-entered', regionId: exit.regionId, spawnId: exit.spawnId }],
    state: {
      persistent: { ...p, regionId: exit.regionId, checkpointId: exit.regionId },
      session: { ...state.session, hero: { x: spawn.x, z: spawn.z } },
    },
  };
}

/** Phần hiển thị của một vùng hang (chỉ đọc, cho tầng game/render): cổng đi tiếp còn khóa, điểm gặp đã xong. */
export function dungeonRegionView(
  region: Pick<RegionDef, 'id' | 'links' | 'interactables'>,
  p: Pick<PersistentState, 'dungeons'>,
  data: Pick<GameData, 'dungeons' | 'encounters'>,
): { lockedGates: string[]; clearedEncounters: string[] } {
  const ref = roomOf(region.id, data.dungeons);
  if (!ref) return { lockedGates: [], clearedEncounters: [] };
  const lockedGates = region.links.filter((l) => doorLocked(p, region.id, l.toRegion, data.dungeons)).map((l) => l.gateId);
  const enc = ref.room.encounterId === undefined ? undefined : getOwn(data.encounters, ref.room.encounterId);
  const clearedEncounters = enc && isRoomCleared(p, ref) ? [enc.anchorId] : [];
  return { lockedGates, clearedEncounters };
}
