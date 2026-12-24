import { describe, expect, it } from 'vitest';
import { HRG_CUA_RE } from '../../../src/core/data/regions/hang-re-gai';
import { HERO_RADIUS } from '../../../src/core/world/move';
import type { Collider } from '../../../src/core/world/region';
import { actorClipName } from '../../../src/render/pixel/RoomView2D';
import { colliderSortZ, ySort } from '../../../src/render/pixel/ysort';

// T-153. Y-sort: vật có chân xa hơn (z nhỏ) vẽ trước, gần hơn vẽ sau và che lên.

const ids = (xs: { id: string }[]): string[] => xs.map((x) => x.id);

describe('colliderSortZ', () => {
  it('hộp lấy mép nam, tròn lấy tâm', () => {
    expect(colliderSortZ({ kind: 'box', x: 2.5, z: 15, w: 3, d: 10 })).toBe(20);
    expect(colliderSortZ({ kind: 'circle', x: 5.5, z: 6, r: 1.4 })).toBe(6);
  });
  it('hộp xoay lấy đỉnh nam nhất', () => {
    expect(colliderSortZ({ kind: 'box', x: 0, z: 0, w: 2, d: 2, rot: Math.PI / 4 })).toBeCloseTo(Math.SQRT2, 9);
  });
});

describe('ySort với vật cản thật của Cửa Rễ', () => {
  const stump = HRG_CUA_RE.colliders.find((c): c is Extract<Collider, { kind: 'circle' }> => c.kind === 'circle' && c.r === 1.4)!;
  const wallW = HRG_CUA_RE.colliders.find((c): c is Extract<Collider, { kind: 'box' }> => c.kind === 'box' && c.x < 10)!;
  const props = [
    { id: 'goc-re', sortZ: colliderSortZ(stump) },
    { id: 'vach-re-tay', sortZ: colliderSortZ(wallW) },
  ];
  it('người đứng sát phía bắc gốc rễ: vẽ trước, bị gốc rễ che', () => {
    const hero = { id: 'hero', sortZ: stump.z - stump.r - HERO_RADIUS, tie: 2 };
    const order = ids(ySort([...props, hero]));
    expect(order.indexOf('hero')).toBeLessThan(order.indexOf('goc-re'));
  });
  it('người đứng phía nam gốc rễ: vẽ sau, che gốc rễ', () => {
    const hero = { id: 'hero', sortZ: stump.z + stump.r + HERO_RADIUS, tie: 2 };
    const order = ids(ySort([...props, hero]));
    expect(order.indexOf('hero')).toBeGreaterThan(order.indexOf('goc-re'));
  });
  it('khối vách rễ dài: đứng ở khe phía tây (giữa khối và mép vùng) vẫn sau khối', () => {
    const hero = { id: 'hero', sortZ: wallW.z, tie: 2 };
    expect(ids(ySort([...props, hero])).indexOf('hero')).toBeLessThan(ids(ySort([...props, hero])).indexOf('vach-re-tay'));
  });
  it('bằng z: pet vẽ trước người; bằng nữa giữ thứ tự đưa vào', () => {
    expect(ids(ySort([{ id: 'hero', sortZ: 5, tie: 2 }, { id: 'pet', sortZ: 5, tie: 1 }]))).toEqual(['pet', 'hero']);
    expect(ids(ySort([{ id: 'a', sortZ: 1 }, { id: 'b', sortZ: 1 }, { id: 'c', sortZ: 0 }]))).toEqual(['c', 'a', 'b']);
  });
});

describe('actorClipName', () => {
  const clips = { 'dung-phai': 1, 'di-phai': 1, 'chay-phai': 1, 'dung-trai': 1, 'di-trai': 1 };
  it('dáng theo trạng thái, hướng theo faceRight; thiếu clip chạy thì dùng clip đi', () => {
    expect(actorClipName({ moving: false, running: false, faceRight: true }, clips)).toBe('dung-phai');
    expect(actorClipName({ moving: true, running: true, faceRight: true }, clips)).toBe('chay-phai');
    expect(actorClipName({ moving: true, running: true, faceRight: false }, clips)).toBe('di-trai');
    expect(actorClipName({ moving: true, running: false, faceRight: false }, clips)).toBe('di-trai');
  });
});
