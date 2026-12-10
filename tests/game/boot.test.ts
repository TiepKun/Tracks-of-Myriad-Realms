import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../src/core/state/initial';
import type { GameState } from '../../src/core/state/types';
import { planBoot } from '../../src/game/boot';

function withHero(regionId: string): GameState {
  const s = createInitialState();
  return {
    ...s,
    persistent: { ...s.persistent, hero: { body: 'nu', calling: 'cham-thu' }, regionId },
  };
}

describe('planBoot', () => {
  it('chưa có bản lưu: màn chọn Nhà Chinh Phục', () => {
    expect(planBoot({ kind: 'moi' })).toEqual({ screen: 'hero-select' });
  });
  it('đã nạp có hero: vào thẳng vùng đã lưu ở spawn mặc định', () => {
    const p = planBoot({ kind: 'da-nap', state: withHero('loi-re'), repaired: [] });
    expect(p).toMatchObject({ screen: 'play', regionId: 'loi-re', spawnId: 'tu-tram' });
    expect(p).not.toHaveProperty('toast');
  });
  it('đã nạp không hero: màn chọn, giữ state đã nạp', () => {
    const state = createInitialState();
    expect(planBoot({ kind: 'da-nap', state, repaired: [] })).toEqual({ screen: 'hero-select', initial: state });
  });
  it('có sửa lỗi: kèm toast đếm lỗi', () => {
    const p = planBoot({ kind: 'da-nap', state: withHero('tram-giao-gioi'), repaired: ['a', 'b'] });
    expect(p).toMatchObject({ screen: 'play', spawnId: 'bat-dau', toast: 'Đã sửa 2 lỗi nhỏ trong bản lưu' });
  });
  it('lỗi nạp: giữ nguyên lý do và canStartNew', () => {
    expect(planBoot({ kind: 'loi', reason: 'x', canStartNew: true })).toEqual({
      screen: 'load-error',
      reason: 'x',
      canStartNew: true,
    });
    expect(planBoot({ kind: 'loi', reason: 'y', canStartNew: false })).toMatchObject({ canStartNew: false });
  });
});
