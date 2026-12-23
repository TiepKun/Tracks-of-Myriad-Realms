import { describe, expect, it } from 'vitest';
import { applyCommand } from '../../src/core/state/apply';
import type { GameState } from '../../src/core/state/types';
import { ctx, kinds, loan, ok, reason, stateWith } from '../helpers/t039';

// T-159: trận 1v1 đi qua lệnh StartEncounter (mode 'mot-mot') và SubmitTurn.
const begin = (): GameState => ok(stateWith([loan()]), { kind: 'StartEncounter', encounterId: 'gap-nam-o', mode: 'mot-mot' }).state;
const turn = (s: GameState, kind: 'danh-thuong' | 'ky-nang') =>
  ok(s, { kind: 'SubmitTurn', plan: { turn: s.session.duel!.turn, command: { kind } } });

describe('T-159 trận 1v1 qua lệnh', () => {
  it('mở trận 1v1 không ghi và không mở trận ba ô; không ghi `duel` khi rảnh', () => {
    const r = ok(stateWith([loan()]), { kind: 'StartEncounter', encounterId: 'gap-nam-o', mode: 'mot-mot' });
    expect(r.persist).toBe(false);
    expect(kinds(r.events)).toEqual(['duel-started']);
    expect(r.state.session.battle).toBeNull();
    expect(r.state.session.duel?.team).toEqual(['loan:bo-den-1']);
  });

  it('đang trận 1v1 thì chặn việc khác, chặn lệnh trận cũ, chặn lệnh gửi lặp', () => {
    const s = begin();
    expect(reason(s, { kind: 'StartEncounter', encounterId: 'gap-nam-o', mode: 'mot-mot' })).toContain('Đang trong trận');
    expect(reason(s, { kind: 'SetParty', slots: [null, null, null] })).toContain('Đang trong trận');
    const next = turn(s, 'danh-thuong').state;
    expect(reason(next, { kind: 'SubmitTurn', plan: { turn: 1, command: { kind: 'danh-thuong' } } })).toContain('lượt');
    expect(reason(stateWith([loan()]), { kind: 'SubmitTurn', plan: { turn: 1, command: { kind: 'danh-thuong' } } })).toContain('Không có trận');
    expect(applyCommand(s, { kind: 'SubmitTurn', plan: null as never }, ctx).ok).toBe(false);
  });

  it('thắng: ghi HP về pet, mở thuần hóa, gỡ trận khỏi phiên', () => {
    let s = begin();
    let last = turn(s, 'danh-thuong');
    for (let i = 0; i < 20 && last.state.session.duel; i++) {
      s = last.state;
      const d = s.session.duel!;
      last = turn(s, d.fighters[d.active]!.focus >= 1 ? 'ky-nang' : 'danh-thuong');
    }
    expect(last.persist).toBe(true);
    expect(kinds(last.events)).toEqual(['turn-resolved', 'battle-ended', 'taming-pending']);
    expect(last.state.session.duel).toBeUndefined();
    expect(last.state.persistent.pendingTaming?.encounterId).toBe('gap-nam-o');
    expect(last.state.persistent.pets[0]!.hp).toBeLessThan(32);
  });

  it('thua: về Trạm, đội hồi đầy', () => {
    const s = begin();
    const d = s.session.duel!;
    const weak: GameState = {
      ...s,
      session: { ...s.session, duel: { ...d, foes: [{ ...d.foes[0]!, intentId: 'hat-bao-tu' }], fighters: { 'loan:bo-den-1': { ...d.fighters['loan:bo-den-1']!, hp: 1 } } } },
    };
    const r = turn(weak, 'danh-thuong');
    expect(kinds(r.events)).toEqual(['turn-resolved', 'battle-ended', 'party-healed', 'region-entered']);
    expect(r.state.persistent.regionId).toBe('tram-giao-gioi');
    expect(r.state.persistent.pets[0]!.hp).toBe(32);
    expect(r.state.session.duel ?? null).toBeNull();
  });
});
