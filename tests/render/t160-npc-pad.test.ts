import type { BufferGeometry, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { FLAG_NHAN_DUOC_CUU } from '../../src/core/data/flags';
import { REGIONS } from '../../src/core/data/regions';
import { AssetCache } from '../../src/render/AssetCache';
import { buildGround, GROUND_CELLS } from '../../src/render/props/ground';
import { RegionScene } from '../../src/render/RegionScene';

// T-160: ô đất của NPC có cờ chỉ có khi NPC đang hiện (Nhạn ở Trạm Giao Giới chỉ hiện sau khi được cứu).

const tram = REGIONS['tram-giao-gioi']!;
const nhan = tram.interactables.find((i) => i.id === 'nhan')!;

/** Màu đỉnh của ô (i, j): mỗi ô sáu đỉnh liên tiếp theo thứ tự i rồi j. */
function cellColor(g: BufferGeometry, i: number, j: number): string {
  const a = g.getAttribute('color');
  const k = (i * GROUND_CELLS + j) * 6;
  return [a.getX(k), a.getY(k), a.getZ(k)].map((v) => v.toFixed(4)).join(',');
}
function nhanCell(): [number, number] {
  const cw = tram.size.w / GROUND_CELLS;
  const cd = tram.size.d / GROUND_CELLS;
  return [Math.floor(nhan.x / cw) - 1, Math.floor(nhan.z / cd) - 1];
}
function groundOf(scene: RegionScene): BufferGeometry {
  return (scene.group.children[0] as Mesh).geometry;
}

describe('T-160: ô đất NPC theo cờ', () => {
  it('buildGround: chưa đủ cờ thì ô Nhạn là ô cỏ thường, đủ cờ thì là ô đất; ô Diệp luôn là ô đất', () => {
    const [i, j] = nhanCell();
    const before = buildGround(tram, []);
    const after = buildGround(tram, [FLAG_NHAN_DUOC_CUU]);
    expect(cellColor(before, i, j)).not.toBe(cellColor(after, i, j));
    const diep = tram.interactables.find((x) => x.id === 'diep')!;
    const di = Math.floor(diep.x / (tram.size.w / GROUND_CELLS)) - 1;
    const dj = Math.floor(diep.z / (tram.size.d / GROUND_CELLS)) - 1;
    expect(cellColor(before, di, dj)).toBe(cellColor(after, di, dj));
  });

  it('RegionScene: đổi cờ thì ground dựng lại đúng, quay lại cờ cũ dùng lại, dispose trả hết', () => {
    const cache = new AssetCache();
    const scene = new RegionScene(tram, cache);
    const [i, j] = nhanCell();
    const hidden = cellColor(groundOf(scene), i, j);
    scene.setFlags([FLAG_NHAN_DUOC_CUU]);
    const shown = cellColor(groundOf(scene), i, j);
    expect(shown).not.toBe(hidden);
    scene.setFlags([FLAG_NHAN_DUOC_CUU, 'khac']);
    expect(cellColor(groundOf(scene), i, j)).toBe(shown);
    scene.setFlags([]);
    expect(cellColor(groundOf(scene), i, j)).toBe(hidden);
    scene.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });

  it('RegionScene dựng sẵn với cờ: ô Nhạn là ô đất ngay, setFlags cùng cờ không tăng cache, dispose trả hết', () => {
    const cache = new AssetCache();
    const plain = new RegionScene(tram, new AssetCache());
    const [i, j] = nhanCell();
    const hidden = cellColor(groundOf(plain), i, j);
    plain.dispose();
    const scene = new RegionScene(tram, cache, [FLAG_NHAN_DUOC_CUU]);
    expect(cellColor(groundOf(scene), i, j)).not.toBe(hidden);
    const before = cache.stats();
    scene.setFlags([FLAG_NHAN_DUOC_CUU]);
    expect(cache.stats()).toEqual(before);
    scene.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });
});
