import { NPCS } from '../data/npcs';
import type { NpcLoanDef } from '../data/npcs';
import { REGIONS } from '../data/regions';
import { SPECIES } from '../data/species';
import { getOwn } from '../util/record';
import { busyReason } from './encounter';
import type { CommandResult, GameState, PersistentState, PetInstance, TalkToNpcCommand } from './types';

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

export function talkToNpc(state: GameState, cmd: TalkToNpcCommand): CommandResult {
  const p = state.persistent;
  if (!p.hero) return fail('Hãy chọn Nhà Chinh Phục trước.');
  const busy = busyReason(state);
  if (busy) return fail(busy);
  const npc = typeof cmd.npcId === 'string' ? getOwn(NPCS, cmd.npcId) : undefined;
  const region = getOwn(REGIONS, p.regionId);
  const here = region?.interactables.some((i) => i.id === cmd.npcId && i.kind === 'npc');
  if (!npc || !here || npc.regionId !== p.regionId) return fail('Không có ai như vậy ở đây.');
  const loan = npc.loan;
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
