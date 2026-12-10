import { describe, expect, it } from 'vitest';
import { GAME_DATA, type GameData } from '../../src/core/data/game-data';
import { applyCommand } from '../../src/core/state/apply';
import { tamingView } from '../../src/core/state/taming-view';
import type { GameState } from '../../src/core/state/types';
import { TEST_DATA } from '../fixtures/encounters';
import { attackAll, ctx, kinds, loan, ok, playOut, reason, run, start, stateWith } from '../helpers/t039';

// T-039: StartEncounter, SubmitRound, ChooseTamingAction, LeaveTaming.

const NAM_O = 'gap-nam-o';

describe('T-039 luồng đầy đủ bằng lệnh', () => {
  it('mượn Bọ Đèn → trận Nấm Ô → thắng → pendingTaming → sai → đúng → pet vào đội → đánh lại bị từ chối', () => {
    const initial = stateWith([loan()]);
    let s = initial;
    const started = ok(s, { kind: 'StartEncounter', encounterId: NAM_O });
    expect(started.persist).toBe(false);
    expect(kinds(started.events)).toEqual(['encounter-started']);
    s = started.state;
    expect(s.session.battle?.encounterId).toBe(NAM_O);
    expect(s.persistent).toEqual(initial.persistent); // bắt đầu trận không đổi phần bền

    const done = playOut(s);
    expect(done.last.persist).toBe(true);
    expect(kinds(done.last.events)).toEqual(['round-resolved', 'battle-ended', 'taming-pending']);
    s = done.state;
    expect(s.session.battle).toBeNull();
    expect(s.persistent.pendingTaming).toEqual({ encounterId: NAM_O, speciesId: 'nam-o', wrongTries: 0 });
    // Bọ Đèn mất 2 lần Hất Bào Tử (6) ở vòng 2 và 4: HP về pets[] đúng bằng HP cuối trận.
    expect(s.persistent.pets[0]!.hp).toBe(20);

    const wrong = ok(s, { kind: 'ChooseTamingAction', actionId: 'dua-qua-ngot' });
    expect(wrong.persist).toBe(true);
    expect(wrong.state.persistent.pendingTaming?.wrongTries).toBe(1);
    expect(wrong.events).toEqual([
      { kind: 'taming-feedback', actionId: 'dua-qua-ngot', wrongTries: 1, feedback: expect.stringContaining('Nấm Ô') },
    ]);
    s = wrong.state;

    const right = ok(s, { kind: 'ChooseTamingAction', actionId: 'che-bang-la' });
    expect(right.persist).toBe(true);
    s = right.state;
    expect(s.persistent.pendingTaming).toBeNull();
    expect(s.persistent.flags).toContain('tamed:gap-nam-o');
    expect(s.persistent.pets.map((p) => p.uid)).toEqual(['loan:bo-den-1', 'pet:gap-nam-o']);
    expect(s.persistent.pets[1]).toEqual({
      uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false,
    });
    expect(s.persistent.party).toEqual(['loan:bo-den-1', 'pet:gap-nam-o', null]);
    expect(right.events).toEqual([
      expect.objectContaining({
        kind: 'pet-tamed', uid: 'pet:gap-nam-o', joinedParty: true,
        successText: 'Nấm Ô ngẩng tán dưới lá che và bước đến bên bạn.',
      }),
    ]);

    expect(reason(s, { kind: 'StartEncounter', encounterId: NAM_O })).toContain('đã thuần hóa');
  });
});

describe('T-039 StartEncounter: từ chối', () => {
  const start1 = (s: GameState, id = NAM_O) => reason(s, { kind: 'StartEncounter', encounterId: id });

  it('chưa có hero', () => {
    const s = stateWith();
    expect(start1({ ...s, persistent: { ...s.persistent, hero: null } })).toContain('Nhà Chinh Phục');
  });
  it('điểm gặp không tồn tại, hoặc trùng khóa Object.prototype', () => {
    for (const id of ['khong-co', 'constructor', '__proto__', 'toString']) {
      expect(start1(stateWith(), id)).toContain('không tồn tại');
    }
  });
  it('điểm gặp ở vùng khác', () => {
    const s = stateWith();
    expect(start1({ ...s, persistent: { ...s.persistent, regionId: 'tram-giao-gioi' } })).toContain('vùng hiện tại');
  });
  it('đã có cờ tamed:<id>', () => {
    const s = stateWith([loan()], { flags: ['tamed:gap-nam-o'] });
    expect(start1(s)).toContain('đã thuần hóa');
  });
  it('đã có pet pet:<id> dù thiếu cờ', () => {
    const owned = { uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false };
    expect(start1(stateWith([loan(), owned]))).toContain('đã thuần hóa');
  });
  it('đang chờ thuần hóa', () => {
    const s = stateWith([loan()], { pendingTaming: { encounterId: 'gap-oc', speciesId: 'oc-bac-thang', wrongTries: 0 } });
    expect(start1(s)).toContain('thuần hóa');
  });
  it('đã có trận', () => {
    expect(start1(start(stateWith(), NAM_O))).toContain('Đang trong trận');
  });
  it('đội rỗng gợi ý gặp Diệp', () => {
    expect(start1(stateWith([]))).toBe('Đội chưa có pet. Hãy gặp Diệp ở trạm để nhận pet.');
  });
  it('đội trỏ pet không có trong sổ cũng coi là rỗng', () => {
    const s = stateWith([]);
    expect(start1({ ...s, persistent: { ...s.persistent, party: ['loan:bo-den-9', null, null] } })).toContain('Diệp');
  });
  it('cả đội HP 0', () => {
    expect(start1(stateWith([loan(1, { hp: 0 })]))).toContain('kiệt sức');
  });
  it('requiresFlags của điểm gặp (qua data tiêm vào) chưa đủ', () => {
    const data: GameData = {
      ...GAME_DATA,
      encounters: { ...GAME_DATA.encounters, [NAM_O]: { ...GAME_DATA.encounters[NAM_O]!, requiresFlags: ['mo-khoa'] } },
    };
    const s = stateWith();
    const cmd = { kind: 'StartEncounter', encounterId: NAM_O } as const;
    const denied = applyCommand(s, cmd, { ...ctx, data });
    expect(denied.ok).toBe(false);
    const allowed = applyCommand({ ...s, persistent: { ...s.persistent, flags: ['mo-khoa'] } }, cmd, { ...ctx, data });
    expect(allowed.ok).toBe(true);
  });
  it('từ chối không đổi state', () => {
    const s = stateWith([]);
    const before = JSON.stringify(s);
    expect(run(s, { kind: 'StartEncounter', encounterId: NAM_O }).ok).toBe(false);
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe('T-039 SubmitRound', () => {
  it('chưa có trận thì từ chối', () => {
    expect(reason(stateWith(), { kind: 'SubmitRound', plan: { round: 1, commands: {} } })).toContain('Không có trận');
  });
  it('plan hỏng (null) bị từ chối, không ném', () => {
    const s = start(stateWith(), NAM_O);
    expect(run(s, { kind: 'SubmitRound', plan: null as never }).ok).toBe(false);
  });
  it('vòng còn đánh: persist false, battle cập nhật, bản lưu không đổi', () => {
    const s = start(stateWith(), NAM_O);
    const r = ok(s, { kind: 'SubmitRound', plan: attackAll(s) });
    expect(r.persist).toBe(false);
    expect(kinds(r.events)).toEqual(['round-resolved']);
    expect(r.state.session.battle?.round).toBe(2);
    expect(r.state.persistent).toEqual(s.persistent);
  });
  it('kế hoạch sai vòng bị từ chối', () => {
    const s = start(stateWith(), NAM_O);
    const bad = { ...attackAll(s), round: 5 };
    expect(reason(s, { kind: 'SubmitRound', plan: bad })).toBeTruthy();
  });
  it('gửi lặp ở vòng thắng chỉ tạo một pendingTaming', () => {
    let s = start(stateWith(), NAM_O);
    let winning = null as GameState | null;
    let plan = attackAll(s);
    for (let i = 0; i < 30 && winning === null; i++) {
      plan = attackAll(s);
      const r = ok(s, { kind: 'SubmitRound', plan });
      if (r.state.session.battle === null) winning = r.state;
      else s = r.state;
    }
    expect(winning).not.toBeNull();
    // Gửi lại đúng plan của vòng thắng trên state sau thắng (trận đã xóa) và trên state trước thắng (kết quả như nhau).
    expect(reason(winning!, { kind: 'SubmitRound', plan })).toContain('Không có trận');
    const again = ok(s, { kind: 'SubmitRound', plan });
    expect(again.state.persistent.pendingTaming).toEqual(winning!.persistent.pendingTaming);
    expect(reason(again.state, { kind: 'SubmitRound', plan })).toContain('Không có trận');
  });
  it('thắng trận không thuần hóa được thì không có pendingTaming', () => {
    const s = stateWith([loan(1), loan(2), loan(3)]);
    const c = { ...ctx, data: TEST_DATA };
    const done = playOut(start(s, 'cu-la-ban-thu', c), 30, c);
    expect(kinds(done.last.events)).toEqual(['round-resolved', 'battle-ended']);
    expect(done.state.persistent.pendingTaming).toBeNull();
    expect(done.last.persist).toBe(true);
  });
});

describe('T-039 thua trận', () => {
  const loser = (): GameState => {
    const spare = loan(2, { hp: 3 });
    const lv2 = { uid: 'pet:gap-oc', speciesId: 'oc-bac-thang', level: 2, hp: 5, bond: 1, isLoan: false };
    const s = stateWith([loan(1, { hp: 1 }), spare, lv2], {
      party: ['loan:bo-den-1', null, null],
      inventory: { 'hat-mua': 3, 'khau-phan': 1, 've-do-vet': 2 },
      traces: [{
        id: 't1', speciesId: 'cu-la-ban', quality: 'mo', clueIds: ['a'], inspectedIds: [], encounterId: 'gap-cu-la-ban', status: 'dang-theo',
      }],
      flags: ['tamed:gap-oc', 'co-khac'],
      claimedRewardIds: ['rain-trail-01'],
    });
    return { ...s, session: { hero: { x: 1, z: 1 }, battle: null } };
  };

  it('về Trạm, hồi đầy HP cả đội, giữ pets/inventory/traces/flags, xóa battle, persist', () => {
    const before = loser();
    const done = playOut(start(before, NAM_O));
    expect(done.last.persist).toBe(true);
    expect(kinds(done.last.events)).toEqual(['round-resolved', 'battle-ended', 'party-healed', 'region-entered']);
    expect(done.last.events[1]).toEqual({ kind: 'battle-ended', encounterId: NAM_O, result: 'thua' });
    const after = done.state;
    expect(after.session.battle).toBeNull();
    expect(after.persistent.regionId).toBe('tram-giao-gioi');
    expect(after.persistent.checkpointId).toBe('tram-giao-gioi');
    expect(after.session.hero).toEqual({ x: 15, z: 24 }); // spawn "bat-dau" của Trạm
    expect(after.persistent.pets.map((p) => [p.uid, p.hp])).toEqual([
      ['loan:bo-den-1', 32], ['loan:bo-den-2', 32], ['pet:gap-oc', 44],
    ]);
    const { pets: _p, regionId: _r, checkpointId: _c, ...rest } = after.persistent;
    const { pets: _p0, regionId: _r0, checkpointId: _c0, ...restBefore } = before.persistent;
    expect(rest).toEqual(restBefore);
    expect(after.persistent.pendingTaming).toBeNull();
  });
  it('sau khi thua vẫn đánh lại được điểm gặp (chưa thuần hóa)', () => {
    const after = playOut(start(loser(), NAM_O)).state;
    const back = { ...after, persistent: { ...after.persistent, regionId: 'loi-re', checkpointId: 'loi-re' } };
    expect(ok(back, { kind: 'StartEncounter', encounterId: NAM_O }).ok).toBe(true);
  });
});

describe('T-039 thuần hóa', () => {
  const pending = (extra: Partial<GameState['persistent']> = {}, calling: 'do-dau' | 'cham-thu' = 'do-dau'): GameState =>
    stateWith([loan()], { pendingTaming: { encounterId: NAM_O, speciesId: 'nam-o', wrongTries: 0 }, ...extra }, calling);
  const choose = (s: GameState, actionId: string) => run(s, { kind: 'ChooseTamingAction', actionId });

  it('không có pendingTaming thì từ chối', () => {
    expect(reason(stateWith(), { kind: 'ChooseTamingAction', actionId: 'che-bang-la' })).toContain('thuần hóa');
    expect(reason(stateWith(), { kind: 'LeaveTaming' })).toContain('thuần hóa');
  });
  it('hành động lạ hoặc trùng khóa prototype bị từ chối', () => {
    for (const id of ['khong-co', 'constructor', '__proto__']) {
      expect(reason(pending(), { kind: 'ChooseTamingAction', actionId: id })).toContain('không có trong cảnh');
    }
  });
  it('sai nhiều lần cộng dồn wrongTries, đều persist', () => {
    let s = pending();
    for (const [i, id] of ['dua-qua-ngot', 'vo-tay-goi', 'dua-qua-ngot'].entries()) {
      const r = choose(s, id);
      expect(r.ok && r.persist).toBe(true);
      if (!r.ok) throw new Error(r.reason);
      expect(r.state.persistent.pendingTaming?.wrongTries).toBe(i + 1);
      expect(r.state.persistent.pets).toHaveLength(1);
      s = r.state;
    }
  });
  it('đội đầy: pet vào sổ nhưng không vào đội, joinedParty false', () => {
    const s = stateWith([loan(1), loan(2), loan(3)], { pendingTaming: { encounterId: NAM_O, speciesId: 'nam-o', wrongTries: 0 } });
    const r = choose(s, 'che-bang-la');
    if (!r.ok) throw new Error(r.reason);
    expect(r.state.persistent.pets).toHaveLength(4);
    expect(r.state.persistent.party).toEqual(['loan:bo-den-1', 'loan:bo-den-2', 'loan:bo-den-3']);
    expect(r.events[0]).toMatchObject({ kind: 'pet-tamed', joinedParty: false });
  });
  it('vào ô trống đầu tiên (không nhất thiết sau cùng)', () => {
    const s = stateWith([loan(1), loan(2)], {
      party: [null, 'loan:bo-den-1', 'loan:bo-den-2'],
      pendingTaming: { encounterId: NAM_O, speciesId: 'nam-o', wrongTries: 0 },
    });
    const r = choose(s, 'che-bang-la');
    if (!r.ok) throw new Error(r.reason);
    expect(r.state.persistent.party).toEqual(['pet:gap-nam-o', 'loan:bo-den-1', 'loan:bo-den-2']);
  });
  it('gửi hành động đúng hai lần chỉ thêm một pet', () => {
    const first = choose(pending(), 'che-bang-la');
    if (!first.ok) throw new Error(first.reason);
    const second = choose(first.state, 'che-bang-la');
    expect(second.ok).toBe(false);
    expect(first.state.persistent.pets.filter((p) => p.uid === 'pet:gap-nam-o')).toHaveLength(1);
    expect(first.state.persistent.flags.filter((f) => f === 'tamed:gap-nam-o')).toHaveLength(1);
  });
  it('dữ liệu lệch (đã có pet nhưng vẫn pending) bị từ chối, không nhân đôi pet', () => {
    const dup = { uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 1, hp: 30, bond: 0, isLoan: false };
    const s = stateWith([loan(), dup], { pendingTaming: { encounterId: NAM_O, speciesId: 'nam-o', wrongTries: 0 } });
    expect(choose(s, 'che-bang-la').ok).toBe(false);
  });
  it('LeaveTaming xóa pending, persist, pet về hoang (chưa có pet/cờ), đánh lại được', () => {
    const r = ok(pending(), { kind: 'LeaveTaming' });
    expect(r.persist).toBe(true);
    expect(r.events).toEqual([{ kind: 'taming-left', encounterId: NAM_O }]);
    expect(r.state.persistent.pendingTaming).toBeNull();
    expect(r.state.persistent.flags).toEqual([]);
    expect(r.state.persistent.pets).toHaveLength(1);
    expect(ok(r.state, { kind: 'StartEncounter', encounterId: NAM_O }).ok).toBe(true);
  });
  it('đang trong trận thì không chọn hành động thuần hóa', () => {
    const s = start(stateWith(), NAM_O);
    const mixed = { ...s, persistent: { ...s.persistent, pendingTaming: { encounterId: NAM_O, speciesId: 'nam-o', wrongTries: 0 } } };
    expect(choose(mixed, 'che-bang-la').ok).toBe(false);
  });
});

describe('T-039 tamingView', () => {
  const p = { encounterId: NAM_O, speciesId: 'nam-o', wrongTries: 2 };
  it('null khi không có pendingTaming', () => {
    expect(tamingView(stateWith())).toBeNull();
  });
  it('không lộ correct; có tín hiệu, ba hành động, số lần sai', () => {
    const v = tamingView(stateWith([loan()], { pendingTaming: p }))!;
    expect(v.signal).toBe('Tán rũ xuống khi mưa cuốn ngược.');
    expect(v.speciesName).toBe('Nấm Ô');
    expect(v.actions.map((a) => a.id)).toEqual(['che-bang-la', 'dua-qua-ngot', 'vo-tay-goi']);
    expect(v.wrongTries).toBe(2);
    expect(JSON.stringify(v)).not.toContain('correct');
  });
  it('gợi ý nghề chỉ cho Chăm thú', () => {
    expect(tamingView(stateWith([loan()], { pendingTaming: p }, 'do-dau'))!.hint).toBeNull();
    expect(tamingView(stateWith([loan()], { pendingTaming: p }, 'cham-thu'))!.hint).toBe(
      GAME_DATA.tamings['thuan-nam-o']!.callingHint,
    );
  });
  it('feedback chỉ cho cách sai đã chọn; cách đúng hoặc id lạ cho null', () => {
    const s = stateWith([loan()], { pendingTaming: p });
    expect(tamingView(s, GAME_DATA, 'dua-qua-ngot')!.feedback).toContain('Nấm Ô lùi vào vùng khô');
    expect(tamingView(s, GAME_DATA, 'che-bang-la')!.feedback).toBeNull();
    expect(tamingView(s, GAME_DATA, 'constructor')!.feedback).toBeNull();
    expect(tamingView(s)!.feedback).toBeNull();
  });
});

describe('T-039 lệnh khác bị chặn khi đang trong trận hoặc chờ thuần hóa', () => {
  it('trong trận: UseGate, InspectClue, EnterRegion bị từ chối', () => {
    const s = start(stateWith(), NAM_O);
    expect(reason(s, { kind: 'UseGate', gateId: 'cong-tram' })).toContain('Đang trong trận');
    expect(reason(s, { kind: 'InspectClue', clueId: 'rain-trail-01' })).toContain('Đang trong trận');
    expect(reason(s, { kind: 'EnterRegion', regionId: 'loi-re', spawnId: 'tu-tram' })).toContain('Đang trong trận');
  });
  it('chờ thuần hóa: UseGate, InspectClue bị từ chối; EnterRegion (nạp lại vùng) vẫn được', () => {
    const s = stateWith([loan()], { pendingTaming: { encounterId: NAM_O, speciesId: 'nam-o', wrongTries: 0 } });
    expect(reason(s, { kind: 'UseGate', gateId: 'cong-tram' })).toContain('thuần hóa');
    expect(reason(s, { kind: 'InspectClue', clueId: 'rain-trail-01' })).toContain('thuần hóa');
    expect(ok(s, { kind: 'EnterRegion', regionId: 'loi-re', spawnId: 'tu-tram' }).persist).toBe(true);
  });
});
