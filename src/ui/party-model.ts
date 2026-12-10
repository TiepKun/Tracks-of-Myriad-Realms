import { GAME_DATA } from '../core/data/game-data';
import type { GameData } from '../core/data/game-data';
import { FEED_COST, UPGRADE_COST, upgradePreview } from '../core/state/care';
import type { UpgradePreview } from '../core/state/care';
import type { GameState, PersistentState, PetInstance } from '../core/state/types';

// Dựng view-model cho menu Đội và bàn chăm pet (T-060). Thuần, không DOM, không đổi state.

export type Slots = PersistentState['party'];
export const SLOT_LABELS = ['Trái', 'Giữa', 'Phải'] as const;
export const BOND_MAX = 1;

export interface PetRow {
  uid: string;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  bond: number;
  bondText: string;
  isLoan: boolean;
  /** Ô đội hình 0..2, null nếu không ra sân. */
  slot: number | null;
  slotText: string;
  /** Đang đi theo và đang hiện. */
  followerVisible: boolean;
  followerText: string;
  skillText: string;
}

export interface Roster {
  owned: PetRow[];
  loans: PetRow[];
}

function skillText(pv: UpgradePreview | null): string {
  if (!pv?.skill) return 'Không có kỹ năng';
  const { name, label, now, unit } = pv.skill;
  return `${name} · ${label} ${unit === '%' ? `${now}%` : `${now} ${unit}`}`;
}

export function rowOf(state: GameState, pet: PetInstance, data: GameData = GAME_DATA): PetRow {
  const p = state.persistent;
  const pv = upgradePreview(state, pet.uid, data);
  const slot = p.party.indexOf(pet.uid);
  const follows = p.followerUid === pet.uid;
  const visible = follows && p.followerVisible;
  return {
    uid: pet.uid,
    name: pv?.speciesName ?? pet.speciesId,
    level: pet.level,
    hp: pet.hp,
    maxHp: pv?.hp.maxNow ?? pet.hp,
    bond: pet.bond,
    bondText: `Thân thiết ${pet.bond} / ${BOND_MAX}`,
    isLoan: pet.isLoan,
    slot: slot >= 0 ? slot : null,
    slotText: slot >= 0 ? `Ô ${SLOT_LABELS[slot]}` : 'Chưa ra sân',
    followerVisible: visible,
    followerText: visible ? 'Đang đi theo' : follows ? 'Đi theo (đang ẩn)' : 'Không đi theo',
    skillText: skillText(pv),
  };
}

/** Sổ pet: pet sở hữu và pet mượn tách nhóm, giữ thứ tự sổ. */
export function buildRoster(state: GameState, data: GameData = GAME_DATA): Roster {
  const rows = state.persistent.pets.map((x) => rowOf(state, x, data));
  return { owned: rows.filter((r) => !r.isLoan), loans: rows.filter((r) => r.isLoan) };
}

/** Ba ô đội hình; null là ô trống. */
export function slotRows(state: GameState, data: GameData = GAME_DATA): Array<PetRow | null> {
  return state.persistent.party.map((uid) => {
    const pet = uid === null ? undefined : state.persistent.pets.find((x) => x.uid === uid);
    return pet ? rowOf(state, pet, data) : null;
  });
}

/** Lý do tiếng Việt khi bộ ô không hợp lệ (khớp luật SetParty); null nếu được. */
export function validateSlots(state: GameState, slots: Slots): string | null {
  const alive = slots.some((u) => u !== null && state.persistent.pets.some((x) => x.uid === u && x.hp > 0));
  return alive ? null : 'Đội phải có ít nhất một pet còn HP.';
}

/** Đặt `uid` vào ô `idx`. Pet đang ở ô khác thì hai pet đổi chỗ; ô đích có pet khác mà `uid` chưa ra sân thì pet đó ra khỏi đội. */
export function placeInSlot(slots: Slots, uid: string, idx: 0 | 1 | 2): Slots {
  const next: Slots = [slots[0], slots[1], slots[2]];
  const from = next.indexOf(uid);
  const displaced = next[idx];
  if (from === idx) return next;
  if (from >= 0) next[from] = displaced;
  next[idx] = uid;
  return next;
}

/** "Ra sân đầu tiên": đưa pet vào ô trái. */
export function sendFirst(slots: Slots, uid: string): Slots {
  return placeInSlot(slots, uid, 0);
}

export function removeFromSlots(slots: Slots, uid: string): Slots {
  return [slots[0] === uid ? null : slots[0], slots[1] === uid ? null : slots[1], slots[2] === uid ? null : slots[2]];
}

export interface FeedView {
  can: boolean;
  /** Điều kiện chưa đạt, tiếng Việt; null nếu cho ăn được. */
  reason: string | null;
  cost: { itemName: string; amount: number; have: number };
}

export function feedView(state: GameState, uid: string): FeedView | null {
  const pet = state.persistent.pets.find((x) => x.uid === uid);
  if (!pet) return null;
  const have = state.persistent.inventory['khau-phan'] ?? 0;
  let reason: string | null = null;
  if (pet.isLoan) reason = 'Pet mượn không thể chăm sóc.';
  else if (pet.bond >= BOND_MAX) reason = 'Pet đã no, Thân thiết đã tối đa.';
  else if (have < FEED_COST) reason = `Thiếu Khẩu phần (cần ${FEED_COST}, có ${have}).`;
  return { can: reason === null, reason, cost: { itemName: 'Khẩu phần', amount: FEED_COST, have } };
}

export interface UpgradeView {
  can: boolean;
  reason: string | null;
  hpText: string;
  skillText: string | null;
  costText: string;
}

export function upgradeView(state: GameState, uid: string, data: GameData = GAME_DATA): UpgradeView | null {
  const pv = upgradePreview(state, uid, data);
  if (!pv) return null;
  const changes = pv.nextLevel !== pv.level;
  const hpText = changes
    ? `HP ${pv.hp.now} → ${pv.hp.after} (tối đa ${pv.hp.maxNow} → ${pv.hp.maxAfter})`
    : `HP ${pv.hp.now} / ${pv.hp.maxNow}`;
  const unit = pv.skill?.unit === '%' ? '%' : '';
  const skill = pv.skill
    ? changes
      ? `${pv.skill.name}: ${pv.skill.label} ${pv.skill.now}${unit} → ${pv.skill.after}${unit}`
      : `${pv.skill.name}: ${pv.skill.label} ${pv.skill.now}${unit}`
    : null;
  return {
    can: pv.canUpgrade,
    reason: pv.reason,
    hpText,
    skillText: skill,
    costText: `Chi phí ${UPGRADE_COST} Hạt Mưa (có ${pv.cost.have})`,
  };
}
