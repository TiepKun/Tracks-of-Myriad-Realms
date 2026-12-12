import { describe, expect, it } from 'vitest';
import { SeededRng } from '../../src/core/rng';
import { applyCommand } from '../../src/core/state/apply';
import { createInitialState } from '../../src/core/state/initial';
import type { GameCommand, GameState } from '../../src/core/state/types';

const ctx = { rng: new SeededRng(1) };

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

function run(state: GameState, cmd: GameCommand): GameState {
  const r = applyCommand(deepFreeze(state), cmd, ctx);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
}

const hasViet = (s: string) => /[À-ỹ]/.test(s) || /\s/.test(s);

function ready(): GameState {
  let s = run(createInitialState(), { kind: 'ChooseHero', body: 'nu', calling: 'do-dau' });
  s = run(s, { kind: 'TalkToNpc', npcId: 'diep' });
  s = run(s, { kind: 'UseGate', gateId: 'cong-loi-re' }); // T-033: EnterRegion không còn dùng để đi vùng khác
  return s;
}

describe('applyCommand', () => {
  it('hai dấu cho đúng 2 Hạt Mưa', () => {
    let s = ready();
    s = run(s, { kind: 'InspectClue', clueId: 'rain-trail-01' });
    s = run(s, { kind: 'InspectClue', clueId: 'rain-trail-02' });
    expect(s.persistent.inventory['hat-mua']).toBe(2);
    expect(s.persistent.claimedRewardIds).toEqual(['rain-trail-01', 'rain-trail-02']);
    expect(s.persistent.quest.completedSteps).toContain('inspect:rain-trail-01');
  });

  it('xem 10 lần cùng một dấu vẫn chỉ 1 Hạt Mưa', () => {
    let s = ready();
    for (let i = 0; i < 10; i++) {
      const r = applyCommand(s, { kind: 'InspectClue', clueId: 'rain-trail-01' }, ctx);
      if (!r.ok) throw new Error(r.reason);
      if (i > 0) {
        expect(r.persist).toBe(false);
        expect(r.state).toBe(s);
        expect(r.events).toEqual([{ kind: 'clue-inspected', clueId: 'rain-trail-01', rewards: [] }]);
      } else {
        expect(r.persist).toBe(true);
      }
      s = r.state;
    }
    expect(s.persistent.inventory['hat-mua']).toBe(1);
    expect(s.persistent.claimedRewardIds).toHaveLength(1);
  });

  it('không đột biến state đầu vào (deep freeze)', () => {
    const s = ready();
    expect(() => run(s, { kind: 'InspectClue', clueId: 'rain-trail-02' })).not.toThrow();
    expect(() => run(createInitialState(), { kind: 'ChooseHero', body: 'nam', calling: 'cham-thu' })).not.toThrow();
    expect(s.persistent.inventory['hat-mua']).toBe(0);
  });

  it('từ chối: dấu của vùng khác, chưa chọn hero, dấu không tồn tại', () => {
    const s = ready();
    const wrongRegion = applyCommand(
      run(s, { kind: 'UseGate', gateId: 'cong-tram' }),
      { kind: 'InspectClue', clueId: 'rain-trail-01' },
      ctx,
    );
    const noHero = applyCommand(createInitialState(), { kind: 'InspectClue', clueId: 'rain-trail-01' }, ctx);
    const missing = applyCommand(s, { kind: 'InspectClue', clueId: 'khong-co' }, ctx);
    for (const r of [wrongRegion, noHero, missing]) {
      expect(r.ok).toBe(false);
      if (!r.ok) expect(hasViet(r.reason)).toBe(true);
    }
  });

  it('ChooseHero hai lần bị từ chối', () => {
    const s = run(createInitialState(), { kind: 'ChooseHero', body: 'nam', calling: 'do-dau' });
    expect(s.persistent.hero).toEqual({ body: 'nam', calling: 'do-dau', outfit: 'nguoi-lang-thang' });
    const r = applyCommand(s, { kind: 'ChooseHero', body: 'nu', calling: 'cham-thu' }, ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(hasViet(r.reason)).toBe(true);
  });

  it('EnterRegion: spawn/vùng sai bị từ chối, đúng thì đặt vị trí và checkpoint', () => {
    const s = ready();
    const badSpawn = applyCommand(s, { kind: 'EnterRegion', regionId: 'loi-re', spawnId: 'xxx' }, ctx);
    const badRegion = applyCommand(s, { kind: 'EnterRegion', regionId: 'xxx', spawnId: 'tu-tram' }, ctx);
    for (const r of [badSpawn, badRegion]) {
      expect(r.ok).toBe(false);
      if (!r.ok) expect(hasViet(r.reason)).toBe(true);
    }
    expect(s.persistent.regionId).toBe('loi-re');
    expect(s.persistent.checkpointId).toBe('loi-re');
    expect(s.session.hero).toEqual({ x: 20, z: 52 });
  });
});
