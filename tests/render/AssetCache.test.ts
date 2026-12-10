import { BoxGeometry, MeshToonMaterial } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { AssetCache } from '../../src/render/AssetCache';

describe('AssetCache', () => {
  it('acquire 2 lần, release 2 lần: dispose đúng một lần', () => {
    const cache = new AssetCache();
    const a = cache.box(1, 2, 3);
    const spy = vi.spyOn(a.geometry, 'dispose');
    const b = cache.box(1, 2, 3);
    expect(b.geometry).toBe(a.geometry);
    expect(cache.stats()).toEqual({ entries: 1, refs: 2 });
    cache.release(a.key);
    expect(spy).not.toHaveBeenCalled();
    cache.release(b.key);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
    cache.release(a.key);
    expect(spy).toHaveBeenCalledTimes(1);
  });
  it('material và khóa tùy ý', () => {
    const cache = new AssetCache();
    const m = cache.toon(0xff0000);
    const spy = vi.spyOn(m.material, 'dispose');
    expect(m.material).toBeInstanceOf(MeshToonMaterial);
    cache.acquire('x', () => new BoxGeometry());
    cache.release(m.key);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(cache.stats().entries).toBe(1);
  });
});
