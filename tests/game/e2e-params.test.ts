import { describe, expect, it } from 'vitest';
import { parseE2eParams } from '../../src/game/e2e-params';
import { VFX } from '../../src/render/vfx-defs';

const isFx = (id: string): boolean => Object.hasOwn(VFX, id);
const EMPTY = { seed: null, still: false, hero: null, outfit: null, fx: null, heroAct: null, heroGait: null, gaitFrame: null, hideHero: false, oldBattle: false };
const ALL = 'seed=42&still=1&hero=nu&outfit=trum-re-dem&fx=che-mua&heroAct=danh&heroGait=chay&gaitFrame=7&hideHero=1';

describe('T-130 G5 tham số e2e', () => {
  it('bản thường (không e2e=1): mọi tham số bị bỏ qua', () => {
    expect(parseE2eParams('?' + ALL, isFx)).toEqual(EMPTY);
    expect(parseE2eParams('?e2e=0&' + ALL, isFx)).toEqual(EMPTY);
    expect(parseE2eParams('', isFx)).toEqual(EMPTY);
  });
  it('e2e=1: đọc đúng từng tham số hợp lệ', () => {
    const p = parseE2eParams('?e2e=1&' + ALL, isFx);
    expect(p).toMatchObject({ seed: 42, still: true, hero: 'nu', fx: 'che-mua', heroAct: 'danh', heroGait: 'chay', gaitFrame: 7, hideHero: true });
    expect(parseE2eParams('?e2e=1&hero=nam', isFx).hero).toBe('nam');
    expect(parseE2eParams('?e2e=1', isFx)).toEqual(EMPTY);
  });
  it('giá trị độc hoặc lạ bị bỏ', () => {
    for (const bad of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'khong-co', '']) {
      expect(parseE2eParams(`?e2e=1&fx=${bad}`, isFx).fx).toBeNull();
    }
    expect(parseE2eParams('?e2e=1&outfit=__proto__', isFx).outfit).toBeNull();
    expect(parseE2eParams('?e2e=1&hero=__proto__&heroAct=constructor', isFx)).toEqual(EMPTY);
    for (const bad of ['__proto__', 'bay', '', 'DI']) expect(parseE2eParams(`?e2e=1&heroGait=${bad}`, isFx).heroGait).toBeNull();
    for (const bad of ['-1', '100', '1e1', 'x', '', '007x']) expect(parseE2eParams(`?e2e=1&gaitFrame=${bad}`, isFx).gaitFrame).toBeNull();
    expect(parseE2eParams('?e2e=1&heroGait=idle', isFx).heroGait).toBe('idle');
    for (const bad of ['0', 'true', '']) expect(parseE2eParams(`?e2e=1&hideHero=${bad}`, isFx).hideHero).toBe(false);
    expect(parseE2eParams('?e2e=1&seed=-1', isFx).seed).toBeNull();
    expect(parseE2eParams('?e2e=1&seed=1e3', isFx).seed).toBeNull();
  });
});
