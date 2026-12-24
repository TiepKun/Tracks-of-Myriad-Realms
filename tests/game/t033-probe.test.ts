import { describe, expect, it } from 'vitest';
import { installProbe, type ProbeSource } from '../../src/game/probe';

const source = (): ProbeSource => ({
  regionId: () => 'loi-re',
  hero: () => ({ x: 1, z: 2 }),
  nearest: () => 'rain-trail-01',
  uiBlocking: () => false,
  rendererInfo: () => ({ geometries: 3, textures: 4, programs: 5 }),
});

describe('đầu dò e2e', () => {
  it('không gắn gì khi thiếu ?e2e=1', () => {
    for (const search of ['', '?e2e=0', '?x=1', '?e2e=10']) {
      const win: Record<string, unknown> = {};
      installProbe(win, search, source());
      expect(win.__dcvgProbe).toBeUndefined();
    }
  });
  it('gắn hàm getter khi có ?e2e=1 và trả ảnh chụp đúng hình dạng', () => {
    const win: Record<string, unknown> = {};
    installProbe(win, '?a=1&e2e=1', source());
    const probe = win.__dcvgProbe as () => unknown;
    expect(typeof probe).toBe('function');
    expect(probe()).toEqual({
      regionId: 'loi-re',
      hero: { x: 1, z: 2 },
      heroY: 0,
      nearest: 'rain-trail-01',
      uiBlocking: false,
      screen: 'kham-pha',
      rendererInfo: { geometries: 3, textures: 4, programs: 5 },
      follower: null,
      heroBody: null,
      heroModel: 'nam',
      outfit: null,
      stage: null,
      vfx: null,
      gait: null,
      duel: null, // T-159
      npcs: [], npcGround: {}, // T-140
    });
  });
  it('T-118: heroBody/heroModel lấy từ nguồn khi có', () => {
    const win: Record<string, unknown> = {};
    installProbe(win, '?e2e=1', { ...source(), heroBody: () => 'nu', heroModel: () => 'nu' });
    const p = (win.__dcvgProbe as () => { heroBody: string; heroModel: string })();
    expect([p.heroBody, p.heroModel]).toEqual(['nu', 'nu']);
  });
  it('T-125: outfit lấy từ nguồn khi có', () => {
    const win: Record<string, unknown> = {};
    const outfit = { worn: 'non-tan-rung', model: 'non-tan-rung', unlocked: ['nguoi-lang-thang', 'non-tan-rung'] };
    installProbe(win, '?e2e=1', { ...source(), outfit: () => outfit });
    expect((win.__dcvgProbe as () => { outfit: unknown })().outfit).toEqual(outfit);
  });
  it('chỉ đọc: sửa ảnh chụp không đổi nguồn, mỗi lần gọi là ảnh chụp mới', () => {
    const win: Record<string, unknown> = {};
    const pos = { x: 1, z: 2 };
    installProbe(win, '?e2e=1', { ...source(), hero: () => pos });
    const probe = win.__dcvgProbe as () => { hero: { x: number } };
    const a = probe();
    a.hero.x = 99;
    expect(pos.x).toBe(1);
    expect(probe().hero.x).toBe(1);
  });
  it('không thể ghi đè hay xóa hàm đầu dò', () => {
    const win: Record<string, unknown> = {};
    installProbe(win, '?e2e=1', source());
    const fn = win.__dcvgProbe;
    expect(() => {
      'use strict';
      win.__dcvgProbe = 1;
    }).toThrow();
    expect(win.__dcvgProbe).toBe(fn);
  });
});
