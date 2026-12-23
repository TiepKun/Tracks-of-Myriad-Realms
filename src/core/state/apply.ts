import { FLAG_NHAN_BO_DEN } from '../data/npcs';
import { CLUE_REWARDS, REWARDS } from '../data/rewards';
import { REGIONS } from '../data/regions';
import { GAME_DATA, type GameData } from '../data/game-data';
import { busyReason, chooseTamingAction, leaveTaming, startEncounter, submitRound, submitTurn } from './encounter';
import { feedPet, healParty, setFollower, setParty, toggleFollower, upgradePet } from './care';
import { useFieldAbility } from './field';
import { talkToNpc } from './npc';
import { setOutfit } from './outfit';
import { DEFAULT_OUTFIT } from '../data/outfits';
import { inspectTraceClue, rollTrace } from './trace';
import { doorLockedReason, enterRoom, leaveDungeon, useBrazier } from './dungeon';
import { GATE_LOCKED_TEXT } from '../data/dungeons';
import { START_REGION_ID, START_SPAWN_ID } from './initial';
import { getOwn } from '../util/record';
import type {
  ChooseHeroCommand,
  CommandContext,
  CommandResult,
  EnterRegionCommand,
  GameCommand,
  GameEvent,
  GameState,
  HeroBody,
  HeroCalling,
  InspectClueCommand,
  UseGateCommand,
  RewardGrant,
} from './types';

const fail = (reason: string): CommandResult => ({ ok: false, reason });

const BODIES: readonly string[] = ['nam', 'nu'] satisfies HeroBody[];
const CALLINGS: readonly string[] = ['do-dau', 'cham-thu'] satisfies HeroCalling[];

// Chọn hero và đặt luôn vùng, vị trí khởi đầu trong một kết quả (một lần ghi): không có trạng thái
// "có hero nhưng chưa vào vùng" để kẹt khi ghi bước hai lỗi.
function chooseHero(state: GameState, cmd: ChooseHeroCommand): CommandResult {
  if (state.persistent.hero) return fail('Nhà Chinh Phục đã được chọn.');
  if (typeof cmd.body !== 'string' || !BODIES.includes(cmd.body)) return fail('Hãy chọn dáng của Nhà Chinh Phục.');
  if (typeof cmd.calling !== 'string' || !CALLINGS.includes(cmd.calling)) return fail('Hãy chọn thiên hướng của Nhà Chinh Phục.');
  const start = getOwn(REGIONS, START_REGION_ID);
  const spawn = start ? getOwn(start.spawns, START_SPAWN_ID) : undefined;
  if (!spawn) return fail('Chưa có điểm khởi đầu để vào game.');
  const hero = { body: cmd.body, calling: cmd.calling, outfit: DEFAULT_OUTFIT };
  return {
    ok: true,
    persist: true,
    events: [
      { kind: 'hero-chosen', hero },
      { kind: 'region-entered', regionId: START_REGION_ID, spawnId: START_SPAWN_ID },
    ],
    state: {
      persistent: { ...state.persistent, hero, regionId: START_REGION_ID, checkpointId: START_REGION_ID },
      session: { ...state.session, hero: { x: spawn.x, z: spawn.z } },
    },
  };
}

// Vào lại vùng đang đứng hoặc checkpoint (nạp lại, hồi sinh). Đi sang vùng khác phải qua UseGate.
function enterRegion(state: GameState, cmd: EnterRegionCommand): CommandResult {
  const p = state.persistent;
  if (!p.hero) return fail('Hãy chọn Nhà Chinh Phục trước.');
  const busy = busyReason(state, { allowPendingTaming: true });
  if (busy) return fail(busy);
  const region = getOwn(REGIONS, cmd.regionId);
  if (!region) return fail('Vùng này không tồn tại.');
  const spawn = getOwn(region.spawns, cmd.spawnId);
  if (!spawn) return fail('Điểm xuất hiện này không tồn tại trong vùng.');
  if (cmd.regionId !== p.regionId && cmd.regionId !== p.checkpointId) return fail('Lối này chưa mở.');
  return {
    ok: true,
    persist: true,
    events: [{ kind: 'region-entered', regionId: cmd.regionId, spawnId: cmd.spawnId }],
    state: {
      persistent: { ...p, regionId: cmd.regionId, checkpointId: cmd.regionId },
      session: { ...state.session, hero: { x: spawn.x, z: spawn.z } },
    },
  };
}

function useGate(state: GameState, cmd: UseGateCommand, data: GameData): CommandResult {
  const p = state.persistent;
  if (!p.hero) return fail('Hãy chọn Nhà Chinh Phục trước.');
  const busy = busyReason(state);
  if (busy) return fail(busy);
  const region = getOwn(REGIONS, p.regionId);
  const gate = region?.interactables.find((i) => i.id === cmd.gateId && i.kind === 'gate');
  const link = region?.links.find((l) => l.gateId === cmd.gateId);
  if (!gate || !link) return fail('Không có cổng này ở vùng hiện tại.');
  const required = [...(gate.requiresFlags ?? []), ...(link.requiresFlags ?? [])];
  if (required.includes(FLAG_NHAN_BO_DEN) && !p.flags.includes(FLAG_NHAN_BO_DEN)) return fail('Hãy gặp Diệp trước khi vào rừng.');
  if (required.some((f) => !p.flags.includes(f))) return fail(getOwn(GATE_LOCKED_TEXT, cmd.gateId) ?? 'Lối này chưa mở.');
  // T-137 (M6 §2): cửa sang phòng hang kế tiếp chỉ mở khi phòng hiện tại đã xong.
  const locked = doorLockedReason(p, p.regionId, link.toRegion, data.dungeons);
  if (locked) return fail(locked);
  const dest = getOwn(REGIONS, link.toRegion);
  const spawn = dest ? getOwn(dest.spawns, link.toSpawn) : undefined;
  if (!dest || !spawn) return fail('Lối này chưa mở.');
  // Vào phòng hang: lần đầu vào hang (cờ + lời), tiến trình hang, phòng không trận thì xong ngay (cùng kết quả).
  const entered = enterRoom({ ...p, regionId: link.toRegion, checkpointId: link.toRegion }, link.toRegion, data.dungeons);
  return {
    ok: true,
    persist: true,
    events: [{ kind: 'region-entered', regionId: link.toRegion, spawnId: link.toSpawn, viaGate: cmd.gateId }, ...entered.events],
    state: {
      persistent: entered.persistent,
      session: { ...state.session, hero: { x: spawn.x, z: spawn.z } },
    },
  };
}

// Khoảng cách tới dấu (<= radius + 2,5 m) do tầng game/UI kiểm trước khi gửi lệnh, không kiểm ở đây.
function inspectClue(state: GameState, cmd: InspectClueCommand): CommandResult {
  const p = state.persistent;
  if (!p.hero) return fail('Hãy chọn Nhà Chinh Phục trước.');
  const busy = busyReason(state);
  if (busy) return fail(busy);
  const region = getOwn(REGIONS, p.regionId);
  const clue = region?.interactables.find((i) => i.id === cmd.clueId && i.kind === 'clue');
  if (!clue) return fail('Không có dấu này ở vùng hiện tại.');
  if (clue.requiresFlags?.some((f) => !p.flags.includes(f))) return fail('Dấu này chưa mở.');
  const rewardId = getOwn(CLUE_REWARDS, cmd.clueId);
  const reward = rewardId === undefined ? undefined : getOwn(REWARDS, rewardId);
  if (rewardId === undefined || !reward) return fail('Dấu này chưa có dữ liệu phần thưởng.');

  if (p.claimedRewardIds.includes(rewardId)) {
    // Xem lại dấu đã nhận: không lỗi, không cấp thêm, không cần ghi.
    return {
      ok: true,
      persist: false,
      state,
      events: [{ kind: 'clue-inspected', clueId: cmd.clueId, rewards: [] }],
    };
  }

  const grant: RewardGrant = { rewardId, itemId: reward.itemId, amount: reward.amount };
  const events: GameEvent[] = [
    { kind: 'clue-inspected', clueId: cmd.clueId, rewards: [grant] },
    { kind: 'reward-claimed', rewardId, itemId: reward.itemId, amount: reward.amount },
  ];
  return {
    ok: true,
    persist: true,
    events,
    state: {
      ...state,
      persistent: {
        ...p,
        inventory: { ...p.inventory, [reward.itemId]: (p.inventory[reward.itemId] ?? 0) + reward.amount },
        claimedRewardIds: [...p.claimedRewardIds, rewardId],
        quest: { ...p.quest, completedSteps: [...p.quest.completedSteps, `inspect:${cmd.clueId}`] },
      },
    },
  };
}

/** Thuần: không đột biến `state`, trả object mới. `ctx.rng` dành cho các lệnh sau (gacha); `ctx.data` mặc định `GAME_DATA`. */
export function applyCommand(state: GameState, cmd: GameCommand, ctx: CommandContext): CommandResult {
  const data = ctx.data ?? GAME_DATA;
  switch (cmd.kind) {
    case 'ChooseHero':
      return chooseHero(state, cmd);
    case 'EnterRegion':
      return enterRegion(state, cmd);
    case 'InspectClue':
      return inspectClue(state, cmd);
    case 'UseGate':
      return useGate(state, cmd, data);
    case 'TalkToNpc':
      return talkToNpc(state, cmd, data);
    case 'StartEncounter':
      return startEncounter(state, cmd, data);
    case 'SubmitRound':
      return submitRound(state, cmd, data);
    case 'SubmitTurn':
      return submitTurn(state, cmd, data);
    case 'ChooseTamingAction':
      return chooseTamingAction(state, cmd, data);
    case 'LeaveTaming':
      return leaveTaming(state);
    case 'FeedPet':
      return feedPet(state, cmd);
    case 'UpgradePet':
      return upgradePet(state, cmd, data);
    case 'HealParty':
      return healParty(state, cmd, data);
    case 'SetParty':
      return setParty(state, cmd);
    case 'SetFollower':
      return setFollower(state, cmd);
    case 'ToggleFollower':
      return toggleFollower(state);
    case 'UseFieldAbility':
      return useFieldAbility(state, cmd, data);
    case 'SetOutfit':
      return setOutfit(state, cmd);
    case 'RollTrace':
      return rollTrace(state, ctx.rng, data);
    case 'InspectTraceClue':
      return inspectTraceClue(state, cmd, data);
    case 'UseBrazier':
      return useBrazier(state, cmd, data);
    case 'LeaveDungeon':
      return leaveDungeon(state, cmd, data);
  }
}
