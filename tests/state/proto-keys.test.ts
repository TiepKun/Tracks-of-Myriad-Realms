import { describe, expect, it } from 'vitest';
import { SeededRng } from '../../src/core/rng';
import { applyCommand } from '../../src/core/state/apply';
import { createInitialState } from '../../src/core/state/initial';
import type { GameCommand, GameState } from '../../src/core/state/types';
import { PROTO_IDS } from '../helpers/proto-ids';

const ctx = { rng: new SeededRng(1) };

function inLoiRe(): GameState {
  const s = createInitialState();
  return { ...s, persistent: { ...s.persistent, hero: { body: 'nam', calling: 'do-dau' }, regionId: 'loi-re' } };
}

function expectFail(state: GameState, cmd: GameCommand): void {
  let r: ReturnType<typeof applyCommand> | undefined;
  expect(() => { r = applyCommand(state, cmd, ctx); }).not.toThrow();
  expect(r?.ok).toBe(false);
}

describe('applyCommand: ID trùng khóa prototype', () => {
  for (const id of PROTO_IDS) {
    describe(`ID "${id}"`, () => {
      it('InspectClue clueId lạ bị từ chối', () => {
        expectFail(inLoiRe(), { kind: 'InspectClue', clueId: id });
      });
      it('UseGate gateId lạ bị từ chối', () => {
        expectFail(inLoiRe(), { kind: 'UseGate', gateId: id });
      });
      it('EnterRegion regionId hoặc spawnId lạ bị từ chối', () => {
        expectFail(inLoiRe(), { kind: 'EnterRegion', regionId: id, spawnId: 'tu-tram' });
        expectFail(inLoiRe(), { kind: 'EnterRegion', regionId: 'loi-re', spawnId: id });
      });
      it('state có regionId lạ (bản lưu cũ lọt qua) cũng không làm lệnh ném', () => {
        const s = inLoiRe();
        const bad = { ...s, persistent: { ...s.persistent, regionId: id } };
        expectFail(bad, { kind: 'InspectClue', clueId: 'rain-trail-01' });
        expectFail(bad, { kind: 'UseGate', gateId: 'cong-loi-re' });
      });
    });
  }
});
