import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../src/core/data/regions';
import { commandFor, findInteractable } from '../../src/game/interact';

// T-033: chỉ vật có hành động mới hiện "E · …"; còn lại chỉ hiện tên.
describe('gợi ý tương tác', () => {
  for (const region of Object.values(REGIONS)) {
    for (const i of region.interactables) {
      it(`${region.id}/${i.id}: "E ·" chỉ khi có hành động`, () => {
        const f = findInteractable(region, { x: i.x, z: i.z });
        expect(f).not.toBeNull();
        const hasAction = commandFor(i) !== null || i.kind === 'encounter' || i.kind === 'care-bench';
        expect(f!.interactable.id).toBe(i.id);
        expect(f!.hint.startsWith('E ·')).toBe(hasAction);
        expect(f!.hint.length).toBeGreaterThan(0);
      });
    }
  }
  it('NPC, bàn chăm và đài hiện gợi ý', () => {
    const tram = REGIONS['tram-giao-gioi']!;
    expect(findInteractable(tram, { x: 18, z: 17 })?.hint).toBe('E · Nói chuyện'); // T-040
    expect(findInteractable(tram, { x: 8, z: 22 })?.hint).toBe('E · Bàn chăm pet');
    expect(findInteractable(tram, { x: 23, z: 21 })?.hint).toBe('Đài Dò Vết');
  });
});
