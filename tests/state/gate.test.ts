import { describe, expect, it } from 'vitest';
import { SeededRng } from '../../src/core/rng';
import { applyCommand } from '../../src/core/state/apply';
import { createInitialState } from '../../src/core/state/initial';
import type { GameCommand, GameState } from '../../src/core/state/types';
import { REGIONS } from '../../src/core/data/regions';

const ctx = { rng: new SeededRng(1) };

function run(state: GameState, cmd: GameCommand): GameState {
  const r = applyCommand(state, cmd, ctx);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
}

function atTram(): GameState {
  let s = run(createInitialState(), { kind: 'ChooseHero', body: 'nam', calling: 'cham-thu' });
  s = run(s, { kind: 'EnterRegion', regionId: 'tram-giao-gioi', spawnId: 'bat-dau' });
  return s;
}

describe('UseGate', () => {
  it('qua lại Trạm và Lối Rễ đúng spawn, ghi bản lưu', () => {
    let s = atTram();
    const r = applyCommand(s, { kind: 'UseGate', gateId: 'cong-loi-re' }, ctx);
    if (!r.ok) throw new Error(r.reason);
    expect(r.persist).toBe(true);
    expect(r.events).toEqual([{ kind: 'region-entered', regionId: 'loi-re', spawnId: 'tu-tram', viaGate: 'cong-loi-re' }]);
    s = r.state;
    expect(s.persistent.regionId).toBe('loi-re');
    expect(s.persistent.checkpointId).toBe('loi-re');
    const sp1 = REGIONS['loi-re']!.spawns['tu-tram']!;
    expect(s.session.hero).toEqual({ x: sp1.x, z: sp1.z });
    s = run(s, { kind: 'UseGate', gateId: 'cong-tram' });
    expect(s.persistent.regionId).toBe('tram-giao-gioi');
    const sp2 = REGIONS['tram-giao-gioi']!.spawns['tu-loi-re']!;
    expect(s.session.hero).toEqual({ x: sp2.x, z: sp2.z });
  });

  it('từ chối cổng của vùng khác', () => {
    const r = applyCommand(atTram(), { kind: 'UseGate', gateId: 'cong-tram' }, ctx);
    expect(r.ok).toBe(false);
  });

  it('từ chối khi thiếu cờ yêu cầu', () => {
    const s = atTram();
    const loiRe = REGIONS['tram-giao-gioi']!;
    const old = loiRe.links[0]!;
    loiRe.links[0] = { ...old, requiresFlags: ['mo-cong'] };
    try {
      const r = applyCommand(s, { kind: 'UseGate', gateId: 'cong-loi-re' }, ctx);
      expect(r).toEqual({ ok: false, reason: 'Lối này chưa mở.' });
      const withFlag = { ...s, persistent: { ...s.persistent, flags: ['mo-cong'] } };
      expect(applyCommand(withFlag, { kind: 'UseGate', gateId: 'cong-loi-re' }, ctx).ok).toBe(true);
    } finally {
      loiRe.links[0] = old;
    }
  });

  it('từ chối khi chưa có hero', () => {
    const r = applyCommand(createInitialState(), { kind: 'UseGate', gateId: 'cong-loi-re' }, ctx);
    expect(r.ok).toBe(false);
  });
});
