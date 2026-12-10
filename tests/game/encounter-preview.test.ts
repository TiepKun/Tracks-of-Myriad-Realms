import { describe, expect, it } from 'vitest';
import { buildEncounterPreview } from '../../src/game/encounter-preview';
import { makePet } from '../helpers';
import type { PetUid } from '../../src/core/ids';

describe('buildEncounterPreview', () => {
  it('Nấm Ô: 30 HP, vòng 1 là Xòe Tán không nhắm ô, ba ô trống', () => {
    const p = buildEncounterPreview('gap-nam-o', { party: [null, null, null], pets: [] })!;
    expect(p.speciesName).toBe('Nấm Ô');
    expect(p.enemyHp).toBe(30);
    expect(p.intent).toEqual({ name: 'Xòe Tán', power: 0, target: 'Không nhắm ô' });
    expect(p.slots).toEqual([
      { slot: 'Trái', pet: 'Trống' },
      { slot: 'Giữa', pet: 'Trống' },
      { slot: 'Phải', pet: 'Trống' },
    ]);
    expect(p.note).toContain('Bọ Đèn');
  });
  it('hiện pet trong party, bỏ ghi chú', () => {
    const pet = makePet('bo-den', 1);
    const p = buildEncounterPreview('gap-nam-o', { party: [null, pet.uid, null], pets: [pet] })!;
    expect(p.slots[1]).toEqual({ slot: 'Giữa', pet: 'Bọ Đèn' });
    expect(p.note).toBeNull();
  });
  it('encounter lạ trả null', () => {
    expect(buildEncounterPreview('xxx', { party: [null, null, null] as [PetUid | null, PetUid | null, PetUid | null], pets: [] })).toBeNull();
  });
});
