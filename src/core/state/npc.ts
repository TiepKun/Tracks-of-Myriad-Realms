import type { GameData } from '../data/game-data';
import {
  D03_ENCOUNTER_ID, D03_LINES, D03_PET_UID, D03_REWARD_ID, DIEP_AFTER_RESCUE_LINES, EXTRA_LOANS, FLAG_D03, FLAG_MUON_DOI,
  FLAG_NANG_CAP_DAU, LEND_FULL_LINES, LEND_LINES, NPCS, REPEAT_D03_LINES, TICKET_REWARD_ID, WAIT_UPGRADE_LINES,
} from '../data/npcs';
import { FLAG_CHI_CONG_XONG, FLAG_NHAN_DUOC_CUU } from '../data/flags';
import { REWARDS } from '../data/rewards';
import type { NpcLoanDef } from '../data/npcs';
import { REGIONS } from '../data/regions';
import { SPECIES } from '../data/species';
import { getOwn } from '../util/record';
import { healAll } from './care';
import { busyReason, tamedFlag } from './encounter';
import { returnLoans } from './field';
import type { CommandResult, GameEvent, GameState, PersistentState, PetInstance, TalkToNpcCommand } from './types';

const fail = (reason: string): CommandResult => ({ ok: false, reason });

/**
 * Thêm pet mượn vào sổ và đặt vào ô trái (hoặc ô trống đầu tiên) + đặt cờ. Thuần: trả bản mới.
 * Nếu pet đã có trong sổ thì chỉ đặt cờ. Đội đầy thì pet nằm trong sổ, không đè ô nào.
 */
export function withLoan(p: PersistentState, loan: NpcLoanDef): PersistentState {
  const flags = p.flags.includes(loan.flag) ? p.flags : [...p.flags, loan.flag];
  if (p.pets.some((x) => x.uid === loan.uid)) return { ...p, flags };
  const def = getOwn(SPECIES, loan.speciesId);
  const pet: PetInstance = {
    uid: loan.uid, speciesId: loan.speciesId, level: 1, hp: def?.hpByLevel[0] ?? 1, bond: 0, isLoan: true,
  };
  const party: PersistentState['party'] = [...p.party];
  const slot = party.findIndex((u) => u === null);
  if (slot >= 0) party[slot] = pet.uid;
  return { ...p, flags, pets: [...p.pets, pet], party };
}

export function talkToNpc(state: GameState, cmd: TalkToNpcCommand, data: GameData): CommandResult {
  const r = talkToNpcCore(state, cmd, data);
  return r.ok && cmd.npcId === 'diep' ? backfillTicket(r) : r;
}

/**
 * Bản lưu cũ (trước T-078) đã nâng cấp lần đầu mà chưa nhận Vé Dò Vết: lần gặp Diệp kế tiếp bù vé một lần,
 * theo RewardId. Với bản lưu mới việc này không bao giờ chạy vì vé đã trao cùng `UpgradePet`.
 */
function backfillTicket(r: Extract<CommandResult, { ok: true }>): CommandResult {
  const p = r.state.persistent;
  const reward = getOwn(REWARDS, TICKET_REWARD_ID);
  if (!reward || !p.flags.includes(FLAG_NANG_CAP_DAU) || p.claimedRewardIds.includes(TICKET_REWARD_ID)) return r;
  return {
    ok: true,
    persist: true,
    events: [...r.events, { kind: 'reward-claimed', rewardId: TICKET_REWARD_ID, itemId: reward.itemId, amount: reward.amount }],
    state: {
      ...r.state,
      persistent: {
        ...p,
        inventory: { ...p.inventory, [reward.itemId]: (getOwn(p.inventory, reward.itemId) ?? 0) + reward.amount },
        claimedRewardIds: [...p.claimedRewardIds, TICKET_REWARD_ID],
      },
    },
  };
}

function talkToNpcCore(state: GameState, cmd: TalkToNpcCommand, data: GameData): CommandResult {
  const p = state.persistent;
  if (!p.hero) return fail('Hãy chọn Nhà Chinh Phục trước.');
  const busy = busyReason(state);
  if (busy) return fail(busy);
  const npc = typeof cmd.npcId === 'string' ? getOwn(NPCS, cmd.npcId) : undefined;
  const region = getOwn(REGIONS, p.regionId);
  const spot = region?.interactables.find((i) => i.id === cmd.npcId && i.kind === 'npc');
  // T-140: NPC chỉ có mặt khi đủ cờ của vật đứng (Nhạn ở Trạm sau khi được cứu).
  const here = !!spot && (spot.requiresFlags ?? []).every((f) => p.flags.includes(f));
  if (!npc || !here || npc.regionId !== p.regionId) return fail('Không có ai như vậy ở đây.');
  const loan = npc.loan;
  if (npc.id === 'diep' && loan && p.flags.includes(loan.flag)) {
    const next = diepAfterFirstLoan(state, npc.id, data);
    if (next) return next;
  }
  // T-140: NPC không giao pet mà có cờ đã gặp: lần đầu nói `firstLines` và đặt cờ (lưu), sau đó lời lặp.
  const met = npc.metFlag;
  if (!loan && met !== undefined && !p.flags.includes(met)) {
    return {
      ok: true,
      persist: true,
      state: { ...state, persistent: { ...p, flags: [...p.flags, met] } },
      events: [{ kind: 'npc-talked', npcId: npc.id, lines: npc.firstLines }],
    };
  }
  if (!loan || p.flags.includes(loan.flag)) {
    return {
      ok: true, persist: false, state,
      events: [{ kind: 'npc-talked', npcId: npc.id, lines: npc.repeatLines }],
    };
  }
  return {
    ok: true,
    persist: true,
    state: { ...state, persistent: withLoan(p, loan) },
    events: [{ kind: 'npc-talked', npcId: npc.id, lines: npc.firstLines, loanUid: loan.uid }],
  };
}

const talked = (npcId: string, lines: string[], extra: Partial<Extract<GameEvent, { kind: 'npc-talked' }>> = {}): GameEvent =>
  ({ kind: 'npc-talked', npcId, lines, ...extra });

/**
 * Các bước của Diệp sau lần giao Bọ Đèn đầu (T-057). Trả null nếu chưa tới bước nào (dùng lời thoại lặp thường).
 * 1) D03: đã thuần hóa Nấm Ô, chưa có cờ d03-ve-tram: trả pet mượn, hồi đội, cấp Khẩu phần một lần.
 * 2) Mượn đội săn: đã D03 và Nấm Ô Lv. 2 (điều kiện PM chốt: nâng cấp xong mới đi rừng xa): mượn tối đa hai Bọ Đèn vào ô trống.
 */
function diepAfterFirstLoan(state: GameState, npcId: string, data: GameData): CommandResult | null {
  const p = state.persistent;
  if (!p.flags.includes(FLAG_D03)) {
    if (!p.flags.includes(tamedFlag(D03_ENCOUNTER_ID))) return null;
    return homecoming(state, npcId, data);
  }
  // Kết demo đã trả pet mượn: không mượn thêm. Đã cứu Nhạn (T-140, chỉ có sau kết demo): Diệp có lời mới.
  if (p.flags.includes(FLAG_CHI_CONG_XONG)) {
    const lines = p.flags.includes(FLAG_NHAN_DUOC_CUU) ? DIEP_AFTER_RESCUE_LINES : REPEAT_D03_LINES;
    return { ok: true, persist: false, state, events: [talked(npcId, lines)] };
  }
  const nam = p.pets.find((x) => x.uid === D03_PET_UID && !x.isLoan);
  if (!nam || nam.level < 2) return { ok: true, persist: false, state, events: [talked(npcId, WAIT_UPGRADE_LINES)] };
  if (p.flags.includes(FLAG_MUON_DOI)) {
    return { ok: true, persist: false, state, events: [talked(npcId, REPEAT_D03_LINES)] };
  }
  const missing = EXTRA_LOANS.filter((d) => !p.pets.some((x) => x.uid === d.uid));
  const empty = p.party.filter((u) => u === null).length;
  const n = Math.min(missing.length, empty);
  if (missing.length > 0 && n === 0) return { ok: true, persist: false, state, events: [talked(npcId, LEND_FULL_LINES)] };
  let q = p;
  const loanUids: string[] = [];
  for (const def of missing.slice(0, n)) {
    q = withLoan(q, def);
    loanUids.push(def.uid);
  }
  // Chỉ đặt cờ khi đã đủ suất; còn thiếu thì lần sau có ô trống mượn bù.
  if (missing.length > n) q = { ...q, flags: q.flags.filter((f) => f !== FLAG_MUON_DOI) };
  else if (!q.flags.includes(FLAG_MUON_DOI)) q = { ...q, flags: [...q.flags, FLAG_MUON_DOI] };
  return {
    ok: true, persist: true,
    state: { ...state, persistent: q },
    events: [talked(npcId, LEND_LINES, { loanUids })],
  };
}

function homecoming(state: GameState, npcId: string, data: GameData): CommandResult {
  const p = state.persistent;
  // T-154 (duyệt vòng 2): trả pet mượn theo cùng luật với Chỉ Cổng (`returnLoans`): ô của pet mượn điền bằng pet sở hữu
  // chưa ra sân, đội không để rỗng. Trước D03 chỉ sở hữu được Nấm Ô (Ốc và Cú nằm sau luồng mưa, Che Mưa cần D03).
  const back = returnLoans(p);
  const returnedUids = back.uids;
  const party: PersistentState['party'] = [...back.persistent.party];
  // Bản lưu không còn pet mượn mà đội rỗng (returnLoans không đụng tới): giữ lưới an toàn cũ, Nấm Ô vào ô trái.
  if (party.every((u) => u === null) && back.persistent.pets.some((x) => x.uid === D03_PET_UID)) party[0] = D03_PET_UID;
  const reward = getOwn(REWARDS, D03_REWARD_ID);
  const claim = reward !== undefined && !p.claimedRewardIds.includes(D03_REWARD_ID);
  const healed = healAll({ ...back.persistent, party }, data);
  const events: GameEvent[] = [
    talked(npcId, D03_LINES, returnedUids.length > 0 ? { returnedUids } : {}),
    { kind: 'party-healed' },
  ];
  if (claim) events.push({ kind: 'reward-claimed', rewardId: D03_REWARD_ID, itemId: reward.itemId, amount: reward.amount });
  return {
    ok: true, persist: true, events,
    state: {
      ...state,
      persistent: {
        ...healed,
        flags: [...p.flags, FLAG_D03],
        inventory: claim ? { ...p.inventory, [reward.itemId]: (p.inventory[reward.itemId] ?? 0) + reward.amount } : p.inventory,
        claimedRewardIds: claim ? [...p.claimedRewardIds, D03_REWARD_ID] : p.claimedRewardIds,
      },
    },
  };
}
