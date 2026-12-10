import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../src/core/state/initial';
import { planRecovery } from '../../src/game/recovery';

const heroState = (regionId: string) => {
  const s = createInitialState();
  return { ...s, persistent: { ...s.persistent, hero: { body: 'nam' as const, calling: 'do-dau' as const }, regionId } };
};

describe('planRecovery: không để màn trống chặn input', () => {
  it('đã có vùng nạp thì không làm gì', () => {
    expect(planRecovery(heroState('tram-giao-gioi'), { regionLoaded: true, heroSelectOpen: false })).toEqual({ kind: 'none' });
  });
  it('chưa nạp vùng nào, có hero: nạp state.regionId với spawn mặc định', () => {
    expect(planRecovery(heroState('loi-re'), { regionLoaded: false, heroSelectOpen: false })).toEqual({
      kind: 'load-region',
      regionId: 'loi-re',
      spawnId: 'tu-tram',
    });
  });
  it('chưa nạp vùng nào, chưa hero, màn chọn đã đóng: mở lại màn chọn', () => {
    expect(planRecovery(createInitialState(), { regionLoaded: false, heroSelectOpen: false })).toEqual({ kind: 'hero-select' });
  });
  it('màn chọn đang mở thì giữ nguyên', () => {
    expect(planRecovery(createInitialState(), { regionLoaded: false, heroSelectOpen: true })).toEqual({ kind: 'none' });
  });
});
