import { AFTER_UPGRADE_LINES, FLAG_NANG_CAP_DAU, TICKET_REWARD_ID } from '../data/npcs';
import { REWARDS } from '../data/rewards';
import type { GameData } from '../data/game-data';
import type { PetUid } from '../ids';
import { getOwn } from '../util/record';
import { busyReason } from './encounter';
import { START_REGION_ID } from './initial';
import type {
  CommandResult,
  FeedPetCommand,
  GameEvent,
  GameState,
  HealPartyCommand,
  PersistentState,
  PetInstance,
  SetFollowerCommand,
  SetPartyCommand,
  UpgradePetCommand,
} from './types';

// Lệnh chăm sóc và đội hình (T-057). Hợp đồng: docs/ARCHITECTURE.md mục 5. Luật thuần, không engine.

const fail = (reason: string): CommandResult => ({ ok: false, reason });

/** Lv. 2 là trần của lát cắt demo. */
export const MAX_PET_LEVEL = 2;
export const FEED_COST = 1;
export const UPGRADE_COST = 2;

/** HP tối đa theo cấp; undefined khi loài/bảng không hợp lệ. Cấp vượt bảng lấy phần tử cuối. */
export function maxHpAt(speciesId: string, level: number, data: GameData): number | undefined {
  const table = getOwn(data.species, speciesId)?.hpByLevel;
  if (!table || table.length === 0) return undefined;
  const lv = Number.isInteger(level) && level >= 1 ? level : 1;
  return table[Math.min(lv, table.length) - 1];
}

const itemCount = (p: PersistentState, id: string): number => getOwn(p.inventory, id) ?? 0;

/** Kiểm chung: hero, không bận. Trả lý do hoặc null. */
function gate(state: GameState): string | null {
  if (!state.persistent.hero) return 'Hãy chọn Nhà Chinh Phục trước.';
  return busyReason(state);
}

function ownedPet(p: PersistentState, uid: unknown): PetInstance | string {
  if (typeof uid !== 'string') return 'Không tìm thấy pet này.';
  const pet = p.pets.find((x) => x.uid === uid);
  if (!pet) return 'Không tìm thấy pet này.';
  if (pet.isLoan) return 'Đây là pet mượn, không thể chăm sóc.';
  return pet;
}

const withPets = (p: PersistentState, pet: PetInstance): PetInstance[] => p.pets.map((x) => (x.uid === pet.uid ? pet : x));

export function feedPet(state: GameState, cmd: FeedPetCommand): CommandResult {
  const busy = gate(state);
  if (busy) return fail(busy);
  const p = state.persistent;
  const pet = ownedPet(p, cmd.uid);
  if (typeof pet === 'string') return fail(pet);
  if (pet.bond >= 1) return fail('Pet này đã no, Thân thiết đã đạt mức tối đa của lát cắt này.');
  if (itemCount(p, 'khau-phan') < FEED_COST) return fail('Không đủ Khẩu phần.');
  const fed: PetInstance = { ...pet, bond: 1 };
  return {
    ok: true,
    persist: true,
    events: [{ kind: 'pet-fed', uid: pet.uid, bond: 1 }],
    state: {
      ...state,
      persistent: {
        ...p,
        pets: withPets(p, fed),
        inventory: { ...p.inventory, 'khau-phan': itemCount(p, 'khau-phan') - FEED_COST },
      },
    },
  };
}

export interface UpgradePreview {
  uid: PetUid;
  speciesName: string;
  level: number;
  nextLevel: number;
  canUpgrade: boolean;
  /** Lý do tiếng Việt khi chưa nâng được; null nếu được. */
  reason: string | null;
  hp: { now: number; after: number; maxNow: number; maxAfter: number };
  /** Kỹ năng theo cấp (ví dụ Tán Che giảm 50% -> 75%); null nếu loài không có chỉ số kỹ năng. */
  skill: { id: string; name: string; label: string; now: number; after: number; unit: '%' | 'sát thương' } | null;
  cost: { itemId: 'hat-mua'; amount: number; have: number };
  /** Điều còn thiếu, tiếng Việt, rỗng khi nâng được. */
  missing: string[];
}

/** Xem trước nâng cấp cho UI. null khi không có pet này trong sổ. Không đổi state. */
export function upgradePreview(state: GameState, uid: PetUid, data: GameData): UpgradePreview | null {
  const p = state.persistent;
  const pet = typeof uid === 'string' ? p.pets.find((x) => x.uid === uid) : undefined;
  if (!pet) return null;
  const sp = getOwn(data.species, pet.speciesId);
  const maxNow = maxHpAt(pet.speciesId, pet.level, data) ?? pet.hp;
  const next = Math.min(MAX_PET_LEVEL, pet.level + 1);
  const hasNext = (sp?.hpByLevel.length ?? 0) >= next && pet.level < MAX_PET_LEVEL;
  const maxAfter = hasNext ? (maxHpAt(pet.speciesId, next, data) ?? maxNow) : maxNow;
  const hpAfter = Math.min(maxAfter, pet.hp + (maxAfter - maxNow));
  const skillDef = sp?.skillId !== undefined ? getOwn(data.skills, sp.skillId) : undefined;
  let skill: UpgradePreview['skill'] = null;
  if (skillDef) {
    const arr = skillDef.kind === 'guard' ? skillDef.reductionPctByLevel : skillDef.powerByLevel;
    if (arr && arr.length > 0) {
      const at = (lv: number): number => arr[Math.min(lv, arr.length) - 1]!;
      skill = {
        id: skillDef.id, name: skillDef.name,
        label: skillDef.kind === 'guard' ? 'Giảm sát thương' : 'Sát thương',
        now: at(pet.level), after: at(hasNext ? next : pet.level),
        unit: skillDef.kind === 'guard' ? '%' : 'sát thương',
      };
    }
  }
  const have = itemCount(p, 'hat-mua');
  const missing: string[] = [];
  let reason: string | null = null;
  if (pet.isLoan) reason = 'Đây là pet mượn, không thể nâng cấp.';
  else if (pet.level >= MAX_PET_LEVEL) reason = 'Pet đã đạt cấp tối đa (Lv. 2).';
  else if (!hasNext) reason = 'Loài này chưa nâng cấp được.';
  else {
    if (pet.bond < 1) missing.push('Thân thiết 1 (hãy cho ăn trước)');
    if (have < UPGRADE_COST) missing.push(`${UPGRADE_COST - have} Hạt Mưa`);
    if (missing.length > 0) reason = `Còn thiếu: ${missing.join(', ')}.`;
  }
  return {
    uid: pet.uid,
    speciesName: sp?.name ?? pet.speciesId,
    level: pet.level,
    nextLevel: hasNext ? next : pet.level,
    canUpgrade: reason === null,
    reason,
    hp: { now: pet.hp, after: hpAfter, maxNow, maxAfter },
    skill,
    cost: { itemId: 'hat-mua', amount: UPGRADE_COST, have },
    missing,
  };
}

export function upgradePet(state: GameState, cmd: UpgradePetCommand, data: GameData): CommandResult {
  const busy = gate(state);
  if (busy) return fail(busy);
  const p = state.persistent;
  const pet = ownedPet(p, cmd.uid);
  if (typeof pet === 'string') return fail(pet);
  const pv = upgradePreview(state, pet.uid, data);
  if (!pv || !pv.canUpgrade) return fail(pv?.reason ?? 'Không nâng cấp được pet này.');
  const upgraded: PetInstance = { ...pet, level: pv.nextLevel, hp: pv.hp.after };
  const first = !p.flags.includes(FLAG_NANG_CAP_DAU);
  // Lần nâng cấp đầu: Diệp để một Vé Dò Vết trên Đài (T-078), một lần theo RewardId, cùng kết quả với việc nâng cấp.
  const reward = first && !p.claimedRewardIds.includes(TICKET_REWARD_ID) ? getOwn(REWARDS, TICKET_REWARD_ID) : undefined;
  const events: GameEvent[] = [{
    kind: 'pet-upgraded', uid: pet.uid, level: upgraded.level, hp: upgraded.hp, maxHp: pv.hp.maxAfter,
    cost: UPGRADE_COST, ...(first ? { lines: AFTER_UPGRADE_LINES } : {}),
  }];
  const inventory: Record<string, number> = { ...p.inventory, 'hat-mua': pv.cost.have - UPGRADE_COST };
  if (reward) {
    inventory[reward.itemId] = itemCount(p, reward.itemId) + reward.amount;
    events.push({ kind: 'reward-claimed', rewardId: TICKET_REWARD_ID, itemId: reward.itemId, amount: reward.amount });
  }
  return {
    ok: true,
    persist: true,
    events,
    state: {
      ...state,
      persistent: {
        ...p,
        pets: withPets(p, upgraded),
        inventory,
        claimedRewardIds: reward ? [...p.claimedRewardIds, TICKET_REWARD_ID] : p.claimedRewardIds,
        flags: first ? [...p.flags, FLAG_NANG_CAP_DAU] : p.flags,
      },
    },
  };
}

/** Hồi đầy HP mọi pet trong sổ (cả pet mượn). Thuần, dùng chung với D03. */
export function healAll(p: PersistentState, data: GameData): PersistentState {
  return {
    ...p,
    pets: p.pets.map((pet) => {
      const max = maxHpAt(pet.speciesId, pet.level, data);
      return max === undefined ? pet : { ...pet, hp: max };
    }),
  };
}

export function healParty(state: GameState, _cmd: HealPartyCommand, data: GameData): CommandResult {
  const busy = gate(state);
  if (busy) return fail(busy);
  if (state.persistent.regionId !== START_REGION_ID) return fail('Chỉ hồi phục đội được ở Trạm Giao Giới.');
  return {
    ok: true,
    persist: true,
    events: [{ kind: 'party-healed' }],
    state: { ...state, persistent: healAll(state.persistent, data) },
  };
}

export function setParty(state: GameState, cmd: SetPartyCommand): CommandResult {
  const busy = gate(state);
  if (busy) return fail(busy);
  const p = state.persistent;
  const slots: unknown = cmd.slots;
  if (!Array.isArray(slots) || slots.length !== 3) return fail('Đội hình phải có đúng ba ô.');
  const seen = new Set<string>();
  const next: PersistentState['party'] = [null, null, null];
  for (let i = 0; i < 3; i++) {
    const u: unknown = slots[i];
    if (u === null) continue;
    if (typeof u !== 'string' || !p.pets.some((x) => x.uid === u)) return fail('Có pet trong đội hình không có trong sổ pet.');
    if (seen.has(u)) return fail('Một pet không thể đứng hai ô.');
    seen.add(u);
    next[i] = u;
  }
  const alive = p.pets.some((x) => seen.has(x.uid) && x.hp > 0);
  if (!alive) return fail('Đội phải có ít nhất một pet còn HP.');
  const same = next.every((u, i) => u === p.party[i]);
  return {
    ok: true,
    persist: !same,
    events: [{ kind: 'party-set', slots: next }],
    state: same ? state : { ...state, persistent: { ...p, party: next } },
  };
}

export function setFollower(state: GameState, cmd: SetFollowerCommand): CommandResult {
  const busy = gate(state);
  if (busy) return fail(busy);
  const p = state.persistent;
  if (cmd.uid === null) {
    if (p.followerUid === null && !p.followerVisible) return { ok: true, persist: false, state, events: [{ kind: 'follower-set', uid: null, visible: false }] };
    return {
      ok: true, persist: true, events: [{ kind: 'follower-set', uid: null, visible: false }],
      state: { ...state, persistent: { ...p, followerUid: null, followerVisible: false } },
    };
  }
  const pet = ownedPet(p, cmd.uid);
  if (typeof pet === 'string') return fail(pet === 'Đây là pet mượn, không thể chăm sóc.' ? 'Pet mượn không thể đi theo.' : pet);
  // Chọn pet đi theo thì hiện luôn ("Cho đi theo"); ToggleFollower mới ẩn/hiện sau đó.
  if (p.followerUid === pet.uid && p.followerVisible) {
    return { ok: true, persist: false, state, events: [{ kind: 'follower-set', uid: pet.uid, visible: true }] };
  }
  return {
    ok: true, persist: true, events: [{ kind: 'follower-set', uid: pet.uid, visible: true }],
    state: { ...state, persistent: { ...p, followerUid: pet.uid, followerVisible: true } },
  };
}

export function toggleFollower(state: GameState): CommandResult {
  const busy = gate(state);
  if (busy) return fail(busy);
  const p = state.persistent;
  if (p.followerUid === null) return fail('Chưa có pet đi theo.');
  const visible = !p.followerVisible;
  return {
    ok: true, persist: true, events: [{ kind: 'follower-set', uid: p.followerUid, visible }],
    state: { ...state, persistent: { ...p, followerVisible: visible } },
  };
}
