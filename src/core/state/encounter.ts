import { createBattle } from '../combat/create';
import { resolveRound } from '../combat/resolve';
import { createDuel, resolveTurn } from '../duel';
import type { Fighter } from '../combat/types';
import type { GameData } from '../data/game-data';
import { REGIONS } from '../data/regions';
import type { EncounterId, PetUid } from '../ids';
import { getOwn } from '../util/record';
import { START_REGION_ID, START_SPAWN_ID } from './initial';
import { clearRoom, isRoomCleared, respawnPoint, roomOf } from './dungeon';
import { enemyDefsOf } from '../data/enemies';
import type {
  ChooseTamingActionCommand,
  CommandResult,
  GameEvent,
  GameState,
  PersistentState,
  PetInstance,
  StartEncounterCommand,
  SubmitRoundCommand,
  SubmitTurnCommand,
} from './types';

// Lệnh trận và thuần hóa (T-039). Hợp đồng: docs/ARCHITECTURE.md mục 5 và 6.
// `SubmitRound` là nơi duy nhất gọi `resolveRound`.

const fail = (reason: string): CommandResult => ({ ok: false, reason });

export const tamedFlag = (encounterId: string): string => `tamed:${encounterId}`;

/** HP tối đa của pet theo cấp; cấp vượt bảng thì lấy phần tử cuối. undefined khi loài hoặc bảng không hợp lệ. */
function maxHpOf(pet: PetInstance, data: GameData): number | undefined {
  const table = getOwn(data.species, pet.speciesId)?.hpByLevel;
  if (!table || table.length === 0) return undefined;
  const lv = Number.isInteger(pet.level) && pet.level >= 1 ? pet.level : 1;
  return table[Math.min(lv, table.length) - 1];
}

/** Đang trong trận ba ô hoặc trận 1v1. */
const inBattle = (state: GameState): boolean => Boolean(state.session.battle ?? state.session.duel);

/** Phần chung của hai loại trận mà bước kết trận cần. */
interface FinishedBattle { encounterId: EncounterId; fighters: Record<PetUid, Fighter> }

/** Lý do không được làm việc khác khi đang trong trận hoặc đang chờ thuần hóa; null nếu rảnh. */
export function busyReason(state: GameState, opts: { allowPendingTaming?: boolean } = {}): string | null {
  if (inBattle(state)) return 'Đang trong trận, hãy đánh xong trận này trước.';
  if (!opts.allowPendingTaming && state.persistent.pendingTaming) {
    return 'Hãy hoàn tất hoặc rời màn thuần hóa trước.';
  }
  return null;
}

export function startEncounter(state: GameState, cmd: StartEncounterCommand, data: GameData): CommandResult {
  const p = state.persistent;
  if (!p.hero) return fail('Hãy chọn Nhà Chinh Phục trước.');
  if (inBattle(state)) return fail('Đang trong trận, hãy đánh xong trận này trước.');
  if (p.pendingTaming) return fail('Hãy hoàn tất hoặc rời màn thuần hóa trước.');
  if (typeof cmd.encounterId !== 'string') return fail('Điểm gặp này không tồn tại.');
  const enc = getOwn(data.encounters, cmd.encounterId);
  if (!enc) return fail('Điểm gặp này không tồn tại.');
  if (enc.regionId !== p.regionId) return fail('Điểm gặp này không ở vùng hiện tại.');
  if (p.flags.includes(tamedFlag(enc.id)) || p.pets.some((pet) => pet.uid === `pet:${enc.id}`)) {
    return fail('Bạn đã thuần hóa pet ở điểm gặp này rồi.');
  }
  // Điểm gặp chỉ bắt đầu được khi vùng hiện tại có vật neo (kind 'encounter') khớp anchorId.
  const anchor = getOwn(REGIONS, p.regionId)?.interactables.find((i) => i.id === enc.anchorId && i.kind === 'encounter');
  if (!anchor) return fail('Không có điểm gặp này ở đây.');
  const needed = [...enc.requiresFlags, ...(anchor.requiresFlags ?? [])];
  if (needed.some((f) => !p.flags.includes(f))) return fail('Điểm gặp này chưa mở.');
  // T-137: trận chặn cửa của phòng hang đã xong thì không đánh lại (gai đã tan).
  const room = roomOf(enc.regionId, data.dungeons);
  if (room && room.room.encounterId === enc.id && isRoomCleared(p, room)) return fail('Gai ở đây đã tan.');
  // Điểm gặp của một cuộc săn (T-078) chỉ mở khi dấu vết của nó đã ở `mo-diem-gap`.
  const hunt = Object.values(data.hunts).find((h) => h.encounterId === enc.id);
  if (hunt) {
    const trace = p.traces.find((t) => t.id === hunt.id);
    if (!trace) return fail('Chưa có dấu vết dẫn tới đây. Hãy dò vết ở Đài Dò Vết trước.');
    if (trace.status === 'dang-theo') return fail('Hãy tìm đủ manh mối để mở điểm gặp này.');
    if (trace.status !== 'mo-diem-gap') return fail('Điểm gặp này chưa mở.');
  }

  const byUid = new Map<PetUid, PetInstance>(p.pets.map((pet) => [pet.uid, pet]));
  const [a, b, c] = p.party.map((uid) => (uid === null ? null : (byUid.get(uid) ?? null)));
  const slots = [a ?? null, b ?? null, c ?? null] as const;
  if (slots.every((s) => s === null)) return fail('Đội chưa có pet. Hãy gặp Diệp ở trạm để nhận pet.');
  if (slots.every((s) => s === null || s.hp <= 0)) {
    return fail(room ? 'Cả đội đã kiệt sức. Hãy nghỉ ở Đài Lửa Tinh.' : 'Cả đội đã kiệt sức. Hãy về trạm để hồi phục.');
  }

  if (cmd.mode === 'mot-mot') {
    const duel = createDuel(enc, slots.filter((s): s is PetInstance => s !== null), data);
    if (!duel.ok) return fail(duel.reason);
    return {
      ok: true, persist: false, events: [{ kind: 'duel-started', encounterId: enc.id }],
      state: { ...state, session: { ...state.session, duel: duel.duel } },
    };
  }
  const made = createBattle(enc, slots, data);
  if (!made.ok) return fail(made.reason);
  return {
    ok: true,
    persist: false, // không ghi: tải lại giữa trận đứng ở điểm gặp với HP đã lưu (checkpoint trước trận)
    // `intent` là ý định của địch chính (trái nhất).
    events: [{ kind: 'encounter-started', encounterId: enc.id, intent: made.battle.enemies.find((e) => e !== null)!.intent }],
    state: { ...state, session: { ...state.session, battle: made.battle } },
  };
}

function healAll(pets: readonly PetInstance[], data: GameData): PetInstance[] {
  return pets.map((pet) => {
    const max = maxHpOf(pet, data);
    return max === undefined ? pet : { ...pet, hp: max };
  });
}

function battleWon(state: GameState, battle: FinishedBattle, data: GameData): { persistent: PersistentState; events: GameEvent[] } {
  const p = state.persistent;
  const pets = p.pets.map((pet) => {
    const f = getOwn(battle.fighters, pet.uid);
    return f ? { ...pet, hp: f.hp } : pet;
  });
  const enc = getOwn(data.encounters, battle.encounterId);
  const tamingId = enc ? getOwn(data.species, enc.speciesId)?.tamingId : undefined;
  const canTame =
    !!enc && enc.tameable && tamingId !== undefined && getOwn(data.tamings, tamingId) !== undefined &&
    !p.flags.includes(tamedFlag(enc.id));
  const events: GameEvent[] = [{ kind: 'battle-ended', encounterId: battle.encounterId, result: 'thang' }];
  let pendingTaming: PersistentState['pendingTaming'] = null;
  if (enc && canTame) {
    pendingTaming = { encounterId: enc.id, speciesId: enc.speciesId, wrongTries: 0 };
    events.push({ kind: 'taming-pending', encounterId: enc.id, speciesId: enc.speciesId });
  }
  let persistent: PersistentState = { ...p, pets, pendingTaming };
  if (enc) {
    // T-137 (M6 §2): quái Nhiễm Gai không thuần hóa; gai tan thì loài pet gốc chạy về rừng (Lõi Gai, boss không tính).
    const fled = [...new Set(enemyDefsOf(enc).flatMap((d) =>
      d !== null && d.variant === 'nhiem-gai' && getOwn(data.species, d.speciesId)?.skillId !== undefined ? [d.speciesId] : []))];
    if (fled.length > 0) events.push({ kind: 'gai-tan', encounterId: enc.id, speciesIds: fled });
    // Trận chặn cửa của phòng hang: phòng xong, cửa đi tiếp mở; phòng boss đặt `bossDefeated` (cùng kết quả).
    const room = roomOf(enc.regionId, data.dungeons);
    if (room && room.room.encounterId === enc.id) {
      const cleared = clearRoom(persistent, room);
      persistent = cleared.persistent;
      events.push(...cleared.events);
    }
  }
  return { persistent, events };
}

/**
 * Thua: đội hồi đầy, không mất pet. Ngoài hang về Trạm (luật cũ). Trong hang (T-137, M6 §4) về Đài Lửa Tinh đang kích
 * hoạt, chưa có thì cửa phòng 1; phòng đã xong vẫn xong, trận dở tính lại từ đầu (không ghi gì vào tiến trình hang).
 */
function battleLost(state: GameState, battle: FinishedBattle, data: GameData): { next: GameState; events: GameEvent[] } {
  const p = state.persistent;
  const enc = getOwn(data.encounters, battle.encounterId);
  const room = enc ? roomOf(enc.regionId, data.dungeons) : undefined;
  let to: { regionId: string; spawnId: string } = { regionId: START_REGION_ID, spawnId: START_SPAWN_ID };
  if (room) {
    const r = respawnPoint(p, room.dungeon);
    if (getOwn(getOwn(REGIONS, r.regionId)?.spawns ?? {}, r.spawnId)) to = r;
  }
  const spawn = getOwn(getOwn(REGIONS, to.regionId)?.spawns ?? {}, to.spawnId);
  return {
    next: {
      persistent: { ...p, regionId: to.regionId, checkpointId: to.regionId, pets: healAll(p.pets, data) },
      session: { hero: spawn ? { x: spawn.x, z: spawn.z } : state.session.hero, battle: null },
    },
    events: [
      { kind: 'battle-ended', encounterId: battle.encounterId, result: 'thua' },
      { kind: 'party-healed' },
      { kind: 'region-entered', regionId: to.regionId, spawnId: to.spawnId },
    ],
  };
}

export function submitRound(state: GameState, cmd: SubmitRoundCommand, data: GameData): CommandResult {
  const battle = state.session.battle;
  if (!battle) return fail('Không có trận nào đang diễn ra.');
  if (typeof cmd.plan !== 'object' || cmd.plan === null) return fail('Lệnh của vòng này không hợp lệ.');
  const r = resolveRound(battle, cmd.plan, data);
  if (!r.ok) return fail(r.reason);
  const resolved: GameEvent = { kind: 'round-resolved', round: battle.round, events: r.events };

  if (r.battle.phase === 'lap-lenh') {
    return {
      ok: true, persist: false, events: [resolved],
      state: { ...state, session: { ...state.session, battle: r.battle } },
    };
  }
  if (r.battle.phase === 'thang') {
    const won = battleWon(state, r.battle, data);
    return {
      ok: true, persist: true, events: [resolved, ...won.events],
      state: { persistent: won.persistent, session: { ...state.session, battle: null } },
    };
  }
  const lost = battleLost(state, r.battle, data);
  return { ok: true, persist: true, events: [resolved, ...lost.events], state: lost.next };
}

/** T-159. Một lệnh của trận 1v1; nơi duy nhất gọi `resolveTurn`. Kết trận dùng chung luật với trận ba ô. */
export function submitTurn(state: GameState, cmd: SubmitTurnCommand, data: GameData): CommandResult {
  const { duel, ...session } = state.session;
  if (!duel) return fail('Không có trận nào đang diễn ra.');
  const plan = cmd.plan;
  if (typeof plan !== 'object' || plan === null || typeof plan.command !== 'object' || plan.command === null) {
    return fail('Lệnh của lượt này không hợp lệ.');
  }
  const r = resolveTurn(duel, plan, data);
  if (!r.ok) return fail(r.reason);
  const resolved: GameEvent = { kind: 'turn-resolved', turn: duel.turn, events: r.events };
  if (r.duel.phase === 'thang') {
    const won = battleWon(state, r.duel, data);
    return { ok: true, persist: true, events: [resolved, ...won.events], state: { persistent: won.persistent, session } };
  }
  if (r.duel.phase === 'thua') {
    const lost = battleLost(state, r.duel, data);
    return { ok: true, persist: true, events: [resolved, ...lost.events], state: lost.next };
  }
  return { ok: true, persist: false, events: [resolved], state: { ...state, session: { ...session, duel: r.duel } } };
}

export function chooseTamingAction(state: GameState, cmd: ChooseTamingActionCommand, data: GameData): CommandResult {
  const p = state.persistent;
  const pending = p.pendingTaming;
  if (!pending) return fail('Không có cuộc thuần hóa nào đang chờ.');
  if (inBattle(state)) return fail('Đang trong trận, hãy đánh xong trận này trước.');
  const enc = getOwn(data.encounters, pending.encounterId);
  const tamingId = getOwn(data.species, pending.speciesId)?.tamingId;
  const taming = tamingId === undefined ? undefined : getOwn(data.tamings, tamingId);
  if (!enc || !taming) return fail('Cuộc thuần hóa này thiếu dữ liệu.');
  if (typeof cmd.actionId !== 'string') return fail('Hành động này không có trong cảnh thuần hóa.');
  const action = taming.actions.find((a) => a.id === cmd.actionId);
  if (!action) return fail('Hành động này không có trong cảnh thuần hóa.');

  if (!action.correct) {
    const wrongTries = pending.wrongTries + 1;
    return {
      ok: true, persist: true,
      events: [{ kind: 'taming-feedback', actionId: action.id, feedback: action.feedback, wrongTries }],
      state: { ...state, persistent: { ...p, pendingTaming: { ...pending, wrongTries } } },
    };
  }

  const uid = `pet:${enc.id}`;
  if (p.pets.some((pet) => pet.uid === uid) || p.flags.includes(tamedFlag(enc.id))) {
    return fail('Bạn đã thuần hóa pet ở điểm gặp này rồi.');
  }
  const species = getOwn(data.species, enc.speciesId);
  const hp = species?.hpByLevel[0];
  if (!species || hp === undefined) return fail('Cuộc thuần hóa này thiếu dữ liệu.');
  const pet: PetInstance = { uid, speciesId: enc.speciesId, level: 1, hp, bond: 0, isLoan: false };
  const slot = p.party.indexOf(null);
  const party: PersistentState['party'] = [p.party[0], p.party[1], p.party[2]];
  if (slot >= 0) party[slot] = uid;
  // Thuần hóa xong loài của dấu vết thì dấu vết hoàn thành, cùng kết quả (T-078).
  const completing = p.traces.filter((t) => t.encounterId === enc.id && t.status !== 'xong');
  const traces = p.traces.map((t) => (completing.includes(t) ? { ...t, status: 'xong' as const } : t));
  return {
    ok: true, persist: true,
    events: [
      {
        kind: 'pet-tamed', uid, speciesId: enc.speciesId, encounterId: enc.id, actionId: action.id,
        feedback: action.feedback, successText: taming.successText, joinedParty: slot >= 0,
      },
      ...completing.map((t): GameEvent => ({ kind: 'trace-completed', traceId: t.id })),
    ],
    state: {
      ...state,
      persistent: { ...p, pets: [...p.pets, pet], party, traces, flags: [...p.flags, tamedFlag(enc.id)], pendingTaming: null },
    },
  };
}

export function leaveTaming(state: GameState): CommandResult {
  const pending = state.persistent.pendingTaming;
  if (!pending) return fail('Không có cuộc thuần hóa nào đang chờ.');
  return {
    ok: true, persist: true,
    events: [{ kind: 'taming-left', encounterId: pending.encounterId }],
    state: { ...state, persistent: { ...state.persistent, pendingTaming: null } },
  };
}
