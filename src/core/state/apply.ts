import { CLUE_REWARDS, REWARDS } from '../data/rewards';
import { REGIONS } from '../data/regions';
import type { Rng } from '../rng';
import { getOwn } from '../util/record';
import type {
  ChooseHeroCommand,
  CommandResult,
  EnterRegionCommand,
  GameCommand,
  GameEvent,
  GameState,
  InspectClueCommand,
  UseGateCommand,
  RewardGrant,
} from './types';

const fail = (reason: string): CommandResult => ({ ok: false, reason });

function chooseHero(state: GameState, cmd: ChooseHeroCommand): CommandResult {
  if (state.persistent.hero) return fail('Nhà Chinh Phục đã được chọn.');
  const hero = { body: cmd.body, calling: cmd.calling };
  return {
    ok: true,
    persist: true,
    events: [{ kind: 'hero-chosen', hero }],
    state: { ...state, persistent: { ...state.persistent, hero } },
  };
}

function enterRegion(state: GameState, cmd: EnterRegionCommand): CommandResult {
  const region = getOwn(REGIONS, cmd.regionId);
  if (!region) return fail('Vùng này không tồn tại.');
  const spawn = getOwn(region.spawns, cmd.spawnId);
  if (!spawn) return fail('Điểm xuất hiện này không tồn tại trong vùng.');
  return {
    ok: true,
    persist: true,
    events: [{ kind: 'region-entered', regionId: cmd.regionId, spawnId: cmd.spawnId }],
    state: {
      persistent: { ...state.persistent, regionId: cmd.regionId, checkpointId: cmd.regionId },
      session: { ...state.session, hero: { x: spawn.x, z: spawn.z } },
    },
  };
}

function useGate(state: GameState, cmd: UseGateCommand): CommandResult {
  const p = state.persistent;
  if (!p.hero) return fail('Hãy chọn Nhà Chinh Phục trước.');
  const region = getOwn(REGIONS, p.regionId);
  const gate = region?.interactables.find((i) => i.id === cmd.gateId && i.kind === 'gate');
  const link = region?.links.find((l) => l.gateId === cmd.gateId);
  if (!gate || !link) return fail('Không có cổng này ở vùng hiện tại.');
  const required = [...(gate.requiresFlags ?? []), ...(link.requiresFlags ?? [])];
  if (required.some((f) => !p.flags.includes(f))) return fail('Lối này chưa mở.');
  const dest = getOwn(REGIONS, link.toRegion);
  const spawn = dest ? getOwn(dest.spawns, link.toSpawn) : undefined;
  if (!dest || !spawn) return fail('Lối này chưa mở.');
  return {
    ok: true,
    persist: true,
    events: [{ kind: 'region-entered', regionId: link.toRegion, spawnId: link.toSpawn, viaGate: cmd.gateId }],
    state: {
      persistent: { ...p, regionId: link.toRegion, checkpointId: link.toRegion },
      session: { ...state.session, hero: { x: spawn.x, z: spawn.z } },
    },
  };
}

// Khoảng cách tới dấu (<= radius + 2,5 m) do tầng game/UI kiểm trước khi gửi lệnh, không kiểm ở đây.
function inspectClue(state: GameState, cmd: InspectClueCommand): CommandResult {
  const p = state.persistent;
  if (!p.hero) return fail('Hãy chọn Nhà Chinh Phục trước.');
  const region = getOwn(REGIONS, p.regionId);
  const clue = region?.interactables.find((i) => i.id === cmd.clueId && i.kind === 'clue');
  if (!clue) return fail('Không có dấu này ở vùng hiện tại.');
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

/** Thuần: không đột biến `state`, trả object mới. `ctx.rng` dành cho các lệnh sau (gacha, combat). */
export function applyCommand(state: GameState, cmd: GameCommand, _ctx: { rng: Rng }): CommandResult {
  switch (cmd.kind) {
    case 'ChooseHero':
      return chooseHero(state, cmd);
    case 'EnterRegion':
      return enterRegion(state, cmd);
    case 'InspectClue':
      return inspectClue(state, cmd);
    case 'UseGate':
      return useGate(state, cmd);
  }
}
