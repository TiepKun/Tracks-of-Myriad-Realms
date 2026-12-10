import { describe, expect, it } from 'vitest';
import { speciesHpTable } from '../../src/core/data/species';
import { toSave } from '../../src/core/save/serialize';
import { validateSave } from '../../src/core/save/validate';
import { createInitialState } from '../../src/core/state/initial';
import type { GameState } from '../../src/core/state/types';

const ctx = { species: speciesHpTable() };
const mk = (over: Partial<GameState['persistent']>) => {
  const s = createInitialState();
  const st: GameState = { persistent: { ...s.persistent, hero: { body: 'nam', calling: 'do-dau' }, ...over }, session: { hero: null, battle: null } };
  return JSON.parse(JSON.stringify(toSave(st, '2026-12-11T00:00:00.000Z')));
};

describe('T-040 bù cờ nhan-bo-den cho save cũ', () => {
  it('đã ở Lối Rễ, không cờ không pet: bù cờ và Bọ Đèn mượn ô trái', () => {
    const { save, repaired } = validateSave(mk({ regionId: 'loi-re' }), ctx);
    expect(save.flags).toContain('nhan-bo-den');
    expect(save.pets.map((p) => p.uid)).toEqual(['loan:bo-den-1']);
    expect(save.party[0]).toBe('loan:bo-den-1');
    expect(repaired.some((m) => m.includes('nhan-bo-den'))).toBe(true);
    expect(validateSave(save, ctx).repaired).toEqual([]);
  });
  it('còn ở Trạm nhưng đã nhận dấu: bù', () => {
    const { save } = validateSave(mk({ claimedRewardIds: ['rain-trail-01'] }), ctx);
    expect(save.flags).toContain('nhan-bo-den');
  });
  it('đã có pet mượn: chỉ bù cờ, không thêm pet', () => {
    const pet = { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 20, bond: 0, isLoan: true };
    const { save } = validateSave(mk({ regionId: 'loi-re', pets: [pet], party: [pet.uid, null, null] }), ctx);
    expect(save.pets).toHaveLength(1);
    expect(save.pets[0]!.hp).toBe(20);
    expect(save.flags).toContain('nhan-bo-den');
  });
  it('mới ở Trạm, chưa làm gì: không bù', () => {
    const { save, repaired } = validateSave(mk({}), ctx);
    expect(save.flags).not.toContain('nhan-bo-den');
    expect(repaired).toEqual([]);
  });
});
