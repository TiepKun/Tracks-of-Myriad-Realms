import { describe, expect, it } from 'vitest';
import { LEND_FULL_LINES, LEND_LINES, NPCS, REPEAT_D03_LINES, D03_LINES, WAIT_UPGRADE_LINES } from '../../src/core/data/npcs';
import type { GameState, PetInstance } from '../../src/core/state/types';
import { ok } from '../helpers/t039';
import { afterTaming } from '../helpers/t057';

const talk = (s: GameState) => ok(s, { kind: 'TalkToNpc', npcId: 'diep' });
const linesOf = (r: ReturnType<typeof talk>): string[] => {
  const ev = r.events.find((e) => e.kind === 'npc-talked');
  return ev && ev.kind === 'npc-talked' ? ev.lines : [];
};
const withParty = (s: GameState, party: GameState['persistent']['party'], extra: PetInstance[] = []): GameState => ({
  ...s, persistent: { ...s.persistent, pets: [...s.persistent.pets, ...extra], party },
});
const other = (uid: string): PetInstance => ({ uid, speciesId: 'oc-bac-thang', level: 1, hp: 38, bond: 0, isLoan: false });

describe('T-077 lời thoại Diệp theo giai đoạn', () => {
  it('đã nhận Bọ Đèn, chưa D03: lời thoại lặp thường', () => {
    const s = afterTaming();
    // trước D03 nhưng chưa thuần hóa: dùng trạng thái sau lần giao đầu
    const early = { ...s, persistent: { ...s.persistent, flags: s.persistent.flags.filter((f) => !f.startsWith('tamed:')) } };
    expect(linesOf(talk(early))).toEqual(NPCS.diep!.repeatLines);
  });
  it('sau thuần hóa: D03 trả Bọ Đèn', () => {
    expect(linesOf(talk(afterTaming()))).toEqual(D03_LINES);
  });
  it('sau D03, trước Lv. 2: nhắc nuôi và nâng cấp, không nói Bọ Đèn vẫn theo', () => {
    const s = talk(afterTaming()).state;
    const lines = linesOf(talk(s));
    expect(lines).toEqual(WAIT_UPGRADE_LINES);
    expect(lines.join(' ')).not.toContain('Bọ Đèn');
  });
  it('Lv. 2: mượn đội, rồi lời lặp sau mượn', () => {
    let s = talk(afterTaming()).state;
    s = ok(s, { kind: 'FeedPet', uid: 'pet:gap-nam-o' }).state;
    s = ok(s, { kind: 'UpgradePet', uid: 'pet:gap-nam-o' }).state;
    const lend = talk(s);
    expect(linesOf(lend)).toEqual(LEND_LINES);
    expect(linesOf(talk(lend.state))).toEqual(REPEAT_D03_LINES);
  });
});

describe('T-077 mượn đội săn bù suất', () => {
  const upgraded = (): GameState => {
    let s = talk(afterTaming()).state;
    s = ok(s, { kind: 'FeedPet', uid: 'pet:gap-nam-o' }).state;
    return ok(s, { kind: 'UpgradePet', uid: 'pet:gap-nam-o' }).state;
  };
  it('chỉ còn 1 ô trống: cho 1, chưa đặt cờ; lần sau có ô thì bù, đặt cờ, không trùng uid', () => {
    const s = upgraded();
    const one = withParty(s, ['pet:khac', 'pet:gap-nam-o', null], [other('pet:khac')]);
    const r1 = talk(one);
    expect(r1.persist).toBe(true);
    expect(r1.state.persistent.flags).not.toContain('muon-doi-san');
    expect(r1.state.persistent.party).toEqual(['pet:khac', 'pet:gap-nam-o', 'loan:bo-den-1']);
    // đầy, chưa đủ suất: nói đội đầy
    expect(linesOf(talk(r1.state))).toEqual(LEND_FULL_LINES);
    // gỡ pet khác ra, còn ô trống
    const freed = withParty(r1.state, [null, 'pet:gap-nam-o', 'loan:bo-den-1']);
    const r2 = talk(freed);
    const q = r2.state.persistent;
    expect(q.flags).toContain('muon-doi-san');
    expect(q.pets.filter((x) => x.isLoan).map((x) => x.uid).sort()).toEqual(['loan:bo-den-1', 'loan:bo-den-2']);
    expect(new Set(q.party.filter((u) => u !== null)).size).toBe(3);
    expect(linesOf(talk(r2.state))).toEqual(REPEAT_D03_LINES);
  });
});
