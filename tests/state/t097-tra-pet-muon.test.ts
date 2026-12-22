import { describe, expect, it } from 'vitest';
import { speciesHpTable } from '../../src/core/data/species';
import { migrate } from '../../src/core/save/migrate';
import { fromSave, serialize, toSave } from '../../src/core/save/serialize';
import { validateSave } from '../../src/core/save/validate';
import { returnLoans } from '../../src/core/state/field';
import type { GameState, PetInstance } from '../../src/core/state/types';
import { loan, ok, reason, run, stateWith } from '../helpers/t039';
import { afterTaming } from '../helpers/t057';

// T-097: Chỉ Cổng là kết demo, trả mọi pet mượn trong cùng kết quả (GAME-BRIEF dòng 43).

const cu = (over: Partial<PetInstance> = {}): PetInstance => ({
  uid: 'pet:gap-cu-la-ban', speciesId: 'cu-la-ban', level: 1, hp: 36, bond: 0, isLoan: false, ...over,
});
const nam = (): PetInstance => ({ uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false });
const FLAGS = ['nhan-bo-den', 'tamed:gap-nam-o', 'tamed:gap-cu-la-ban', 'd03-ve-tram', 'mo-luong-mua', 'muon-doi-san'];
const cmd = { kind: 'UseFieldAbility', obstacleId: 'dai-quan-sat' } as const;
const at = (pets: PetInstance[], over: Partial<GameState['persistent']> = {}): GameState =>
  stateWith(pets, { regionId: 'bai-da-chi-phuong', flags: FLAGS, followerUid: 'pet:gap-cu-la-ban', followerVisible: true, ...over });

describe('T-097 kết demo trả pet mượn', () => {
  it('bỏ mọi pet mượn khỏi sổ và đội, giữ Cú đang đi theo, Cú vào ô vừa trống (T-154), phát sự kiện', () => {
    const s = at([nam(), loan(1), loan(2), cu()], { party: ['loan:bo-den-1', 'pet:gap-nam-o', 'loan:bo-den-2'] });
    const r = ok(s, cmd);
    const p = r.state.persistent;
    expect(p.pets.map((x) => x.uid)).toEqual(['pet:gap-nam-o', 'pet:gap-cu-la-ban']);
    expect(p.pets.some((x) => x.isLoan)).toBe(false);
    expect(p.party).toEqual(['pet:gap-cu-la-ban', 'pet:gap-nam-o', null]);
    expect(p.followerUid).toBe('pet:gap-cu-la-ban');
    expect(p.flags).toContain('chi-cong-xong');
    expect(r.persist).toBe(true);
    expect(r.events).toEqual([
      { kind: 'field-ability-used', obstacleId: 'dai-quan-sat', abilityId: 'chi-cong', flag: 'chi-cong-xong' },
      { kind: 'loans-returned', uids: ['loan:bo-den-1', 'loan:bo-den-2'], speciesIds: ['bo-den', 'bo-den'], joinedUids: ['pet:gap-cu-la-ban'] },
    ]);
  });
  it('T-154: ô vừa trống điền pet đi theo trước rồi theo thứ tự sổ; ô người chơi tự để trống giữ trống; thừa pet thì ở sổ', () => {
    const oc: PetInstance = { uid: 'pet:gap-oc', speciesId: 'oc-bac-thang', level: 1, hp: 38, bond: 0, isLoan: false };
    const extra: PetInstance = { ...oc, uid: 'pet:oc-2' };
    // Sổ: Ốc, Nấm Ô, Cú (đi theo), Ốc thứ hai. Ô trái người chơi để trống, ô giữa và phải là Bọ Đèn.
    const base = at([oc, nam(), loan(1), loan(2), cu(), extra], { party: [null, 'loan:bo-den-1', 'loan:bo-den-2'] }).persistent;
    const r = returnLoans(base);
    expect(r.persistent.party).toEqual([null, 'pet:gap-cu-la-ban', 'pet:gap-oc']);
    expect(r.joinedUids).toEqual(['pet:gap-cu-la-ban', 'pet:gap-oc']);
    expect(r.persistent.pets.map((x) => x.uid)).toEqual(['pet:gap-oc', 'pet:gap-nam-o', 'pet:gap-cu-la-ban', 'pet:oc-2']);
    // Pet đã ra sân không bị đưa vào thêm ô khác.
    const seated = at([nam(), loan(1), cu()], { party: ['pet:gap-nam-o', 'loan:bo-den-1', 'pet:gap-cu-la-ban'] }).persistent;
    expect(returnLoans(seated).persistent.party).toEqual(['pet:gap-nam-o', null, 'pet:gap-cu-la-ban']);
    expect(returnLoans(seated).joinedUids).toEqual([]);
  });
  it('đội chỉ có pet mượn: không để rỗng, đặt pet đi theo vào ô trái', () => {
    const r = ok(at([loan(1), loan(2), cu()], { party: ['loan:bo-den-1', 'loan:bo-den-2', null] }), cmd);
    expect(r.state.persistent.party).toEqual(['pet:gap-cu-la-ban', null, null]);
  });
  it('đội chỉ có pet mượn và còn nhiều pet sở hữu: đội không rỗng, không giữ uid đã bỏ', () => {
    const r = ok(at([nam(), loan(1), cu()], { party: ['loan:bo-den-1', null, null] }), cmd);
    const p = r.state.persistent;
    expect(p.party.every((u) => u === null)).toBe(false);
    expect(p.party.every((u) => u === null || p.pets.some((x) => x.uid === u))).toBe(true);
  });
  it("đi theo là Cú (điều kiện của lệnh): giữ nguyên đi theo và hiển thị", () => {
    const r = ok(at([loan(1), cu()], { party: ['loan:bo-den-1', null, null] }), cmd);
    expect(r.state.persistent.followerUid).toBe('pet:gap-cu-la-ban');
    expect(r.state.persistent.followerVisible).toBe(true);
  });
  it('returnLoans: đi theo là pet mượn thì chuyển sang pet sở hữu đầu tiên; hết pet sở hữu thì bỏ đi theo', () => {
    const base = at([loan(1), nam(), cu()], { party: ['loan:bo-den-1', null, null], followerUid: 'loan:bo-den-1', followerVisible: true }).persistent;
    const a = returnLoans(base).persistent;
    expect(a.followerUid).toBe('pet:gap-nam-o');
    expect(a.followerVisible).toBe(true);
    expect(a.party).toEqual(['pet:gap-nam-o', null, null]);
    const only = at([loan(1)], { party: ['loan:bo-den-1', null, null], followerUid: 'loan:bo-den-1', followerVisible: true }).persistent;
    const b = returnLoans(only).persistent;
    expect(b.followerUid).toBeNull();
    expect(b.followerVisible).toBe(false);
    expect(b.pets).toEqual([]);
    expect(returnLoans(b).persistent).toBe(b);
  });
  it('không có pet mượn: chỉ đặt cờ, một sự kiện', () => {
    const r = ok(at([cu(), nam()], { party: ['pet:gap-cu-la-ban', 'pet:gap-nam-o', null] }), cmd);
    expect(r.events).toHaveLength(1);
    expect(r.state.persistent.party).toEqual(['pet:gap-cu-la-ban', 'pet:gap-nam-o', null]);
  });
  it('chạy lặp khi đã có cờ: không đổi gì, không persist, không sự kiện', () => {
    const s1 = ok(at([nam(), loan(1), cu()], { party: ['loan:bo-den-1', 'pet:gap-nam-o', null] }), cmd).state;
    const r2 = ok(s1, cmd);
    expect(r2.persist).toBe(false);
    expect(r2.events).toEqual([]);
    expect(r2.state).toEqual(s1);
  });
  it('tất định và không đột biến đầu vào', () => {
    const s = at([nam(), loan(1), loan(2), cu()], { party: ['loan:bo-den-1', 'pet:gap-nam-o', 'loan:bo-den-2'] });
    expect(run(s, cmd)).toEqual(run(s, cmd));
  });
  it('sau kết demo Diệp không mượn thêm Bọ Đèn (bản chưa nhận đợt mượn đội săn)', () => {
    const flags = FLAGS.filter((f) => f !== 'muon-doi-san');
    const s = ok(at([nam(), loan(1), cu()], { party: ['loan:bo-den-1', 'pet:gap-nam-o', null], flags }), cmd).state;
    const talk = ok({ ...s, persistent: { ...s.persistent, regionId: 'tram-giao-gioi' } }, { kind: 'TalkToNpc', npcId: 'diep' });
    expect(talk.state.persistent.pets.some((x) => x.isLoan)).toBe(false);
  });
  it('round-trip save sau kết demo: validate không sửa gì và không bù lại pet mượn', () => {
    const s = ok(at([nam(), loan(1), loan(2), cu()], { party: ['loan:bo-den-1', 'pet:gap-nam-o', 'loan:bo-den-2'] }), cmd).state;
    const m = migrate(JSON.parse(serialize(toSave(s, '2026-12-12T00:00:00.000Z'))));
    if (!m.ok) throw new Error(m.reason);
    const v = validateSave(m.save, { species: speciesHpTable() });
    expect(v.repaired).toEqual([]);
    expect(fromSave(v.save).pets.some((x) => x.isLoan)).toBe(false);
  });
});

describe('T-154 duyệt vòng 2: D03 trả Bọ Đèn theo cùng luật điền ô với Chỉ Cổng', () => {
  const talk = (st: GameState) => ok(st, { kind: 'TalkToNpc', npcId: 'diep' });
  const withParty = (st: GameState, party: GameState['persistent']['party']): GameState => ({ ...st, persistent: { ...st.persistent, party } });

  it('ô của Bọ Đèn được điền bằng pet sở hữu chưa ra sân, giữ vị trí ô (trước đây Nấm Ô chỉ vào ô trái khi cả đội rỗng)', () => {
    // Người chơi dùng Xếp đội bỏ Nấm Ô khỏi đội, Bọ Đèn ở ô giữa.
    const r = talk(withParty(afterTaming(), [null, 'loan:bo-den-1', null]));
    const p = r.state.persistent;
    expect(p.pets.map((x) => x.uid)).toEqual(['pet:gap-nam-o']);
    expect(p.party).toEqual([null, 'pet:gap-nam-o', null]);
    expect(p.flags).toContain('d03-ve-tram');
    expect(r.events[0]).toMatchObject({ kind: 'npc-talked', returnedUids: ['loan:bo-den-1'] });
  });

  it('luồng thường không đổi: Nấm Ô đang ra sân thì ô Bọ Đèn để trống; Bọ Đèn ô trái, Nấm Ô ở sổ thì Nấm Ô vào ô trái', () => {
    expect(talk(afterTaming()).state.persistent.party).toEqual([null, 'pet:gap-nam-o', null]);
    expect(talk(withParty(afterTaming(), ['loan:bo-den-1', null, null])).state.persistent.party).toEqual(['pet:gap-nam-o', null, null]);
  });

  it('trước D03 chỉ sở hữu được Nấm Ô: Che Mưa bị từ chối, nên chưa tới được Ốc (sau luồng mưa) hay Cú (Bãi Đá)', () => {
    const s = stateWith([loan(1), nam()], {
      regionId: 'loi-re', flags: ['nhan-bo-den', 'tamed:gap-nam-o'], followerUid: 'pet:gap-nam-o', followerVisible: true,
      party: ['loan:bo-den-1', 'pet:gap-nam-o', null],
    });
    expect(reason(s, { kind: 'UseFieldAbility', obstacleId: 'ria-luong-mua' })).toContain('Diệp');
  });
});
