import { FLAG_D03 } from '../data/npcs';
import { FLAG_CHI_CONG_XONG, FLAG_MO_LUONG_MUA } from '../data/flags';
import type { GameData } from '../data/game-data';
import { REGIONS } from '../data/regions';
import { getOwn } from '../util/record';
import type { Interactable, RegionDef } from '../world/region';
import { busyReason } from './encounter';
import type { CommandResult, GameEvent, GameState, PersistentState, PetInstance, UseFieldAbilityCommand } from './types';

// Khả năng ngoài trận (T-058). Luật thuần. Khoảng cách tới chướng ngại do tầng game kiểm trước khi gửi lệnh.

const fail = (reason: string): CommandResult => ({ ok: false, reason });

/** Cờ mà khả năng ngoài trận đặt khi mở chướng ngại. */
export const ABILITY_FLAGS: Readonly<Record<string, string>> = { 'che-mua': FLAG_MO_LUONG_MUA, 'chi-cong': FLAG_CHI_CONG_XONG };

/** Cờ đặt khi mở chướng ngại: với chướng ngại mở gờ đá (`opensLedge`) là `Ledge.flag` của gờ đó (T-130 G2), còn lại theo khả năng. */
export function obstacleFlag(region: Pick<RegionDef, 'ledges'> | undefined, i: Interactable): string | undefined {
  if (i.opensLedge !== undefined) return region?.ledges?.find((l) => l.id === i.opensLedge)?.flag;
  return i.abilityId === undefined ? undefined : getOwn(ABILITY_FLAGS, i.abilityId);
}

const NEED_FOLLOWER: Readonly<Record<string, string>> = {
  'che-mua': 'Cần Nấm Ô đi theo để che mưa.',
  'chi-cong': 'Cần Cú La Bàn đi theo để chỉ cổng.',
  'dung-bac': 'Cần Ốc Bậc Thang đi theo để dựng bậc.',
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
  const flag = obstacleFlag(region, obstacle);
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
  const opened: PersistentState = { ...p, flags: [...p.flags, flag] };
  const events: GameEvent[] = [{ kind: 'field-ability-used', obstacleId: obstacle.id, abilityId: obstacle.abilityId, flag }];
  // Chỉ Cổng là kết demo (GAME-BRIEF): trả mọi pet mượn trong cùng kết quả.
  if (obstacle.abilityId === 'chi-cong') {
    const returned = returnLoans(opened);
    if (returned.uids.length > 0) {
      events.push({ kind: 'loans-returned', uids: returned.uids, speciesIds: returned.speciesIds, joinedUids: returned.joinedUids });
      return { ok: true, persist: true, events, state: { ...state, persistent: returned.persistent } };
    }
  }
  return { ok: true, persist: true, events, state: { ...state, persistent: opened } };
}

/**
 * Bỏ mọi pet mượn khỏi sổ và đội. Ô đội giữ nguyên vị trí; ô của pet mượn được điền lần lượt (trái sang phải) bằng pet
 * sở hữu chưa ra sân: pet đi theo trước, rồi theo thứ tự sổ pet; hết pet thì ô đó trống (T-154: Cú và Ốc thuần hóa khi
 * đội đầy Bọ Đèn chỉ vào sổ, nên kết demo phải đưa chúng ra sân). Ô người chơi tự để trống không bị điền. Đội không
 * được rỗng: nếu vẫn rỗng thì đặt pet đi theo (hoặc pet sở hữu đầu tiên) vào ô trái. Pet đi theo là pet mượn thì chuyển
 * sang pet sở hữu đầu tiên còn lại, không còn thì bỏ đi theo. `joinedUids`: pet vừa vào đội, theo thứ tự ô. Không có pet
 * mượn thì trả đúng `p`.
 */
export function returnLoans(p: PersistentState): { persistent: PersistentState; uids: string[]; speciesIds: string[]; joinedUids: string[] } {
  const loans = p.pets.filter((x) => x.isLoan);
  if (loans.length === 0) return { persistent: p, uids: [], speciesIds: [], joinedUids: [] };
  const gone = new Set(loans.map((x) => x.uid));
  const pets: PetInstance[] = p.pets.filter((x) => !x.isLoan);
  let followerUid = p.followerUid;
  let followerVisible = p.followerVisible;
  if (followerUid !== null && gone.has(followerUid)) {
    followerUid = pets[0]?.uid ?? null;
    if (followerUid === null) followerVisible = false;
  }
  const seated = new Set(p.party.filter((u): u is string => u !== null && !gone.has(u)));
  const bench = pets.filter((x) => !seated.has(x.uid)).sort((a, b) => Number(b.uid === followerUid) - Number(a.uid === followerUid));
  const joinedUids: string[] = [];
  const party = p.party.map((u) => {
    if (u === null || !gone.has(u)) return u;
    const next = bench.shift();
    if (next) joinedUids.push(next.uid);
    return next?.uid ?? null;
  }) as PersistentState['party'];
  if (party.every((u) => u === null)) {
    const first = pets.find((x) => x.uid === followerUid) ?? pets[0];
    if (first) {
      party[0] = first.uid;
      joinedUids.push(first.uid);
    }
  }
  return {
    persistent: { ...p, pets, party, followerUid, followerVisible },
    uids: loans.map((x) => x.uid),
    speciesIds: loans.map((x) => x.speciesId),
    joinedUids,
  };
}
