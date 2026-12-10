import { describe, expect, it } from 'vitest';
import { NPCS } from '../../src/core/data/npcs';
import { createInitialState } from '../../src/core/state/initial';
import type { GameState } from '../../src/core/state/types';
import { loan, ok, reason, run, start, stateWith } from '../helpers/t039';

const atTram = (over: Partial<GameState['persistent']> = {}): GameState => {
  const s = createInitialState();
  return {
    persistent: { ...s.persistent, hero: { body: 'nam', calling: 'do-dau' }, ...over },
    session: { hero: { x: 18, z: 18 }, battle: null },
  };
};
const talk = { kind: 'TalkToNpc', npcId: 'diep' } as const;

describe('T-040 TalkToNpc Diệp', () => {
  it('lần đầu: pet mượn vào ô trái, cờ nhan-bo-den, persist, có lời thoại', () => {
    const r = ok(atTram(), talk);
    const p = r.state.persistent;
    expect(r.persist).toBe(true);
    expect(p.pets).toEqual([{ uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true }]);
    expect(p.party).toEqual(['loan:bo-den-1', null, null]);
    expect(p.flags).toContain('nhan-bo-den');
    const ev = r.events[0];
    expect(ev?.kind).toBe('npc-talked');
    if (ev?.kind === 'npc-talked') expect(ev.lines).toEqual(NPCS.diep!.firstLines);
    expect(NPCS.diep!.firstLines.length).toBeGreaterThanOrEqual(2);
  });
  it('ô trái đã có pet: vào ô trống đầu tiên', () => {
    const other = { uid: 'pet:x', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: false };
    const r = ok(atTram({ pets: [other], party: ['pet:x', null, null] }), talk);
    expect(r.state.persistent.party).toEqual(['pet:x', 'loan:bo-den-1', null]);
  });
  it('gặp lại: không thêm gì, persist false', () => {
    const first = ok(atTram(), talk).state;
    const r = ok(first, talk);
    expect(r.persist).toBe(false);
    expect(r.state.persistent.pets).toHaveLength(1);
    expect(r.events[0]).toMatchObject({ kind: 'npc-talked', npcId: 'diep' });
  });
  it('từ chối: NPC lạ, khóa prototype, sai vùng, chưa có hero', () => {
    reason(atTram(), { kind: 'TalkToNpc', npcId: 'khong-co' });
    reason(atTram(), { kind: 'TalkToNpc', npcId: 'constructor' });
    reason(atTram({ regionId: 'loi-re' }), talk);
    reason(atTram({ hero: null }), talk);
  });
  it('cổng Lối Rễ cần cờ: chưa gặp Diệp bị từ chối, gặp rồi qua được', () => {
    expect(reason(atTram(), { kind: 'UseGate', gateId: 'cong-loi-re' })).toBe('Hãy gặp Diệp trước khi vào rừng.');
    const met = ok(atTram(), talk).state;
    const r = ok(met, { kind: 'UseGate', gateId: 'cong-loi-re' });
    expect(r.state.persistent.regionId).toBe('loi-re');
    expect(run(met, talk).ok).toBe(true);
  });
});

describe('T-056 TalkToNpc bị từ chối khi bận', () => {
  // Đặt người chơi ở Trạm (nơi Diệp đứng) nhưng đang trong trận / chờ thuần hóa, để chỉ có lý do "bận" chặn lệnh.
  const atTramFrom = (s: GameState): GameState => ({ ...s, persistent: { ...s.persistent, regionId: 'tram-giao-gioi' } });

  it('đang trong trận: từ chối, không đổi state', () => {
    const inBattle = atTramFrom(start(stateWith([loan()], { flags: ['nhan-bo-den'] }), 'gap-nam-o'));
    expect(inBattle.session.battle).not.toBeNull();
    expect(reason(inBattle, talk)).toContain('trận');
  });
  it('đang chờ thuần hóa: từ chối', () => {
    const pending = atTramFrom(stateWith([loan()], {
      flags: ['nhan-bo-den'], pendingTaming: { encounterId: 'gap-nam-o', speciesId: 'nam-o', wrongTries: 0 },
    }));
    expect(reason(pending, talk)).toContain('thuần hóa');
  });
  it('đang chờ thuần hóa, chưa nhận Bọ Đèn: vẫn không được nhận qua Diệp', () => {
    const pending = atTramFrom(stateWith([], {
      pendingTaming: { encounterId: 'gap-nam-o', speciesId: 'nam-o', wrongTries: 0 },
    }));
    reason(pending, talk);
    expect(pending.persistent.pets).toEqual([]);
  });
});
