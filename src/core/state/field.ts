import { FLAG_D03 } from '../data/npcs';
import { FLAG_CHI_CONG_XONG, FLAG_MO_LUONG_MUA } from '../data/flags';
import type { GameData } from '../data/game-data';
import { REGIONS } from '../data/regions';
import { getOwn } from '../util/record';
import { busyReason } from './encounter';
import type { CommandResult, GameState, UseFieldAbilityCommand } from './types';

// Khả năng ngoài trận (T-058). Luật thuần. Khoảng cách tới chướng ngại do tầng game kiểm trước khi gửi lệnh.

const fail = (reason: string): CommandResult => ({ ok: false, reason });

/** Cờ mà khả năng ngoài trận đặt khi mở chướng ngại. */
export const ABILITY_FLAGS: Readonly<Record<string, string>> = { 'che-mua': FLAG_MO_LUONG_MUA, 'chi-cong': FLAG_CHI_CONG_XONG };

const NEED_FOLLOWER: Readonly<Record<string, string>> = {
  'che-mua': 'Cần Nấm Ô đi theo để che mưa.',
  'chi-cong': 'Cần Cú La Bàn đi theo để chỉ cổng.',
};

export function useFieldAbility(state: GameState, cmd: UseFieldAbilityCommand, data: GameData): CommandResult {
  const p = state.persistent;
  if (!p.hero) return fail('Hãy chọn Nhà Chinh Phục trước.');
  const busy = busyReason(state);
  if (busy) return fail(busy);
  const region = getOwn(REGIONS, p.regionId);
  const obstacle = typeof cmd.obstacleId === 'string'
    ? region?.interactables.find((i) => i.id === cmd.obstacleId && (i.kind === 'field-obstacle' || i.kind === 'observatory'))
    : undefined;
  if (!obstacle || obstacle.abilityId === undefined) return fail('Không có chướng ngại này ở vùng hiện tại.');
  const flag = getOwn(ABILITY_FLAGS, obstacle.abilityId);
  if (flag === undefined) return fail('Chướng ngại này chưa có cách mở.');
  if (p.flags.includes(flag)) {
    // Đã mở: không lỗi, không ghi, không phát sự kiện lặp.
    return { ok: true, persist: false, state, events: [] };
  }
  if (!p.flags.includes(FLAG_D03)) return fail('Hãy về Trạm gặp Diệp trước đã.');
  const follower = p.followerVisible && p.followerUid !== null ? p.pets.find((x) => x.uid === p.followerUid) : undefined;
  const species = follower ? getOwn(data.species, follower.speciesId) : undefined;
  if (!follower || !species || species.fieldAbilityId !== obstacle.abilityId) {
    return fail(getOwn(NEED_FOLLOWER, obstacle.abilityId) ?? 'Cần pet phù hợp đi theo để mở lối này.');
  }
  return {
    ok: true,
    persist: true,
    events: [{ kind: 'field-ability-used', obstacleId: obstacle.id, abilityId: obstacle.abilityId, flag }],
    state: { ...state, persistent: { ...p, flags: [...p.flags, flag] } },
  };
}
