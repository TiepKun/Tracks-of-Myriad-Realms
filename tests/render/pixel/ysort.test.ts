import { describe, expect, it } from 'vitest';
import { HRG_CUA_RE, HRG_THEM_RE } from '../../../src/core/data/regions/hang-re-gai';
import { HERO_RADIUS } from '../../../src/core/world/move';
import type { Collider } from '../../../src/core/world/region';
import { actorClipName } from '../../../src/render/pixel/RoomView2D';
import { actorInFront, actorInFrontOfLedge, boxColumn, colliderSortZ, depthOrder, ySort } from '../../../src/render/pixel/ysort';
import type { DepthItem, Rect } from '../../../src/render/pixel/ysort';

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
  it('bằng z: pet vẽ trước người; bằng nữa giữ thứ tự đưa vào', () => {
    expect(ids(ySort([{ id: 'hero', sortZ: 5, tie: 2 }, { id: 'pet', sortZ: 5, tie: 1 }]))).toEqual(['pet', 'hero']);
    expect(ids(ySort([{ id: 'a', sortZ: 1 }, { id: 'b', sortZ: 1 }, { id: 'c', sortZ: 0 }]))).toEqual(['c', 'a', 'b']);
  });
});

type Box = Extract<Collider, { kind: 'box' }>;
const box = (c: Collider): Box => {
  if (c.kind !== 'box') throw new Error('không phải hộp');
  return c;
};

describe('actorInFront: nhân vật so với vật cản theo cột x của tâm (review T-153)', () => {
  const boxes = HRG_CUA_RE.colliders.filter((c): c is Box => c.kind === 'box');
  const west = boxes.find((c) => c.x < 10)!; // x 1..4, z 10..20
  const east = boxes.find((c) => c.x > 10)!; // x 16..19, z 8..16
  const stump = HRG_CUA_RE.colliders.find((c) => c.kind === 'circle' && c.r === 1.4)!;

  it('đứng phía bắc khối (cột cắt khối): ở sau, khối che', () => {
    expect(actorInFront({ x: 3, z: 9.3 }, west)).toBe(false);
    expect(actorInFront({ x: 17.5, z: 8 - HERO_RADIUS }, east)).toBe(false);
  });
  it('đứng phía nam khối: ở trước', () => {
    expect(actorInFront({ x: 3, z: 20 + HERO_RADIUS }, west)).toBe(true);
  });
  it('đứng ngang khối (tâm ngoài dải x, chân giữa mép bắc và mép nam): ở trước, khối không cắt mép người', () => {
    expect(actorInFront({ x: 15.6, z: 12 }, east)).toBe(true);
    expect(actorInFront({ x: 4.35, z: 15 }, west)).toBe(true);
    expect(actorInFront({ x: 16 - HERO_RADIUS, z: 8.01 }, east)).toBe(true);
    // Khe phía tây giữa khối và mép vùng (x 0..1): đứng ngang khối, không ở sau khối.
    expect(actorInFront({ x: 0.5, z: 15 }, west)).toBe(true);
  });
  it('đứng chéo phía bắc khối (ngoài dải x, chân bắc hơn mép bắc): ở sau như khóa chân thông thường', () => {
    expect(actorInFront({ x: 15.6, z: 7.5 }, east)).toBe(false);
    expect(actorInFront({ x: 0.5, z: 9.9 }, west)).toBe(false);
  });
  it('đúng mép dải x của hộp tính là đứng cạnh', () => {
    expect(boxColumn(east, 16)).toBeNull();
    expect(boxColumn(east, 19)).toBeNull();
    expect(boxColumn(east, 16.01)).toEqual({ zn: 8, zs: 16 });
  });
  it('vật tròn: theo tâm, bằng tâm thì nhân vật ở trước', () => {
    expect(actorInFront({ x: 5.6, z: 4.2 }, stump)).toBe(false);
    expect(actorInFront({ x: 5.6, z: 8.1 }, stump)).toBe(true);
    expect(actorInFront({ x: 2, z: 6 }, stump)).toBe(true);
  });
  it('hộp xoay 45°: theo mép của hộp ở đúng cột nhân vật đứng', () => {
    // Hình thoi tâm (0, 0), đỉnh cách tâm √2: bắc (0, −√2), đông (√2, 0), nam (0, √2), tây (−√2, 0).
    const diamond = box({ kind: 'box', x: 0, z: 0, w: 2, d: 2, rot: Math.PI / 4 });
    const col = boxColumn(diamond, 1)!;
    expect(col.zn).toBeCloseTo(-(Math.SQRT2 - 1), 9);
    expect(col.zs).toBeCloseTo(Math.SQRT2 - 1, 9);
    // Phía đông bắc, sát cạnh đông bắc: phần đông của hộp nằm nam hơn chân → ở sau.
    expect(actorInFront({ x: 1, z: -0.8 }, diamond)).toBe(false);
    expect(actorInFront({ x: 1, z: 0.8 }, diamond)).toBe(true);
    // Ra ngoài đỉnh đông (đứng cạnh): so với đỉnh đông (z 0).
    expect(actorInFront({ x: 1.8, z: 0.2 }, diamond)).toBe(true);
    expect(actorInFront({ x: 1.8, z: -0.2 }, diamond)).toBe(false);
  });
});

describe('depthOrder: luật theo cặp trên các thứ chồng nhau', () => {
  const r = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0, y0, x1, y1 });
  const wide = r(0, 0, 1000, 1000);
  const east = HRG_CUA_RE.colliders.find((c) => c.kind === 'box' && c.x > 10)!;
  const prop = (id: string, c: Collider, rect = wide): DepthItem & { id: string } => ({ id, sortZ: colliderSortZ(c), tie: 0, shape: { kind: 'collider', collider: c }, rect });
  const actor = (id: string, x: number, z: number, tie: number, rect = wide): DepthItem & { id: string } => ({ id, sortZ: z, tie, shape: { kind: 'actor', x, z }, rect });

  it('người cạnh khối đông (x 15,6, z 12): vẽ sau khối dù khóa tĩnh của khối (16) lớn hơn', () => {
    expect(ids(depthOrder([prop('vach-re-dong', east), actor('hero', 15.6, 12, 2)]))).toEqual(['vach-re-dong', 'hero']);
  });
  it('người và pet ở hai phía của cùng một khối: pet phía bắc (sau khối), người đứng cạnh (trước khối)', () => {
    const order = ids(depthOrder([prop('vach-re-dong', east), actor('hero', 15.6, 12, 2), actor('pet', 17.5, 7.5, 1)]));
    expect(order).toEqual(['pet', 'vach-re-dong', 'hero']);
  });
  it('cặp không chồng nhau trên màn không ràng buộc nhau: giữ thứ tự ySort', () => {
    const far = r(2000, 0, 2100, 100);
    const order = ids(depthOrder([prop('vach-re-dong', east, far), actor('hero', 15.6, 12, 2, r(0, 0, 50, 60))]));
    expect(order).toEqual(['hero', 'vach-re-dong']);
  });
  it('gai cửa (tấm phẳng, khóa 0): người sát vách bắc (z = bán kính) vẫn vẽ sau gai', () => {
    const gate: DepthItem & { id: string } = { id: 'gate:cua-hrg-2', sortZ: 0, tie: 0, shape: { kind: 'flat' }, rect: wide };
    expect(ids(depthOrder([actor('hero', 10, HERO_RADIUS, 2), gate]))).toEqual(['gate:cua-hrg-2', 'hero']);
  });
  it('luật mâu thuẫn thành vòng: vẫn trả đủ mỗi thứ một lần, phá vòng theo ySort', () => {
    const items = [actor('a', 0, 1, 0), actor('b', 0, 2, 0), actor('c', 0, 3, 0)];
    // a < b, b < c, c < a: vòng.
    const rank: Record<string, number> = { a: 0, b: 1, c: 2 };
    const cmp = (x: { id: string }, y: { id: string }): number => ((rank[y.id]! - rank[x.id]! + 3) % 3 === 1 ? -1 : 1);
    const order = ids(depthOrder(items, cmp));
    expect([...order].sort()).toEqual(['a', 'b', 'c']);
    expect(order[0]).toBe('a');
  });
});

describe('Gờ Đá phụ của Thềm Rễ (T-128): khối gờ so với nhân vật', () => {
  const l = HRG_THEM_RE.ledges![0]!;
  const box = { x: l.x, z: l.z, w: l.w, d: l.d };
  const r = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0, y0, x1, y1 });
  const wide = r(0, 0, 1000, 1000);
  const ledge: DepthItem & { id: string } = { id: 'ledge:go-them-re', sortZ: l.z + l.d / 2, tie: 0, shape: { kind: 'ledge', box }, rect: wide };
  const actor = (x: number, z: number): DepthItem & { id: string } => ({ id: 'hero', sortZ: z, tie: 2, shape: { kind: 'actor', x, z }, rect: wide });

  it('đứng trên mặt gờ (kể cả sát mép bắc): luôn vẽ sau khối gờ, không bị khối che', () => {
    for (const [x, z] of [[19, 9], [19, 7.4], [16.4, 10.6], [21.6, 7.2]] as const) {
      expect(actorInFrontOfLedge({ x, z }, box), `${x},${z}`).toBe(true);
      expect(ids(depthOrder([actor(x, z), ledge]))).toEqual(['ledge:go-them-re', 'hero']);
    }
  });
  it('đứng dưới sàn phía bắc gờ: khối gờ che người', () => {
    expect(actorInFrontOfLedge({ x: 19, z: 6.4 }, box)).toBe(false);
    expect(ids(depthOrder([ledge, actor(19, 6.4)]))).toEqual(['hero', 'ledge:go-them-re']);
  });
  it('đứng trên bậc hay dưới sàn phía nam gờ: ở trước khối', () => {
    expect(actorInFrontOfLedge({ x: 19, z: 11.5 }, box)).toBe(true);
    expect(actorInFrontOfLedge({ x: 19, z: 13.4 }, box)).toBe(true);
  });
  it('đứng cạnh gờ (ngoài dải x của mặt gờ): theo luật hộp, ở trước', () => {
    expect(actorInFrontOfLedge({ x: 22.6, z: 9 }, box)).toBe(true);
    expect(actorInFrontOfLedge({ x: 15.4, z: 8 }, box)).toBe(true);
  });
  // Review bước 2: bậc gờ (hình theo cờ, chân ở 12,4 ngoài mặt gờ, khóa 11,01 để vẽ sau khối gờ) gắn vào mặt nam của gờ
  // nên so với nhân vật như khối gờ (RoomView2D đặt hình dạng `ledge` khi manifest ghi `ledge`). Trước đây là tấm phẳng:
  // pet đứng trên mặt gờ sát mép nam (z 10,95 < 11,01) vẽ trước bậc và bị bậc che chân (game-them-re.png).
  const step: DepthItem & { id: string } = { id: 'flag:bac-go-them-re', sortZ: 11.01, tie: 0, shape: { kind: 'ledge', box }, rect: wide };
  it('bậc gờ: người hay pet trên mặt gờ sát mép nam vẽ sau bậc (không bị che chân); khối gờ vẫn vẽ trước bậc', () => {
    for (const [x, z] of [[19, 10.95], [19, 11], [18.2, 10.6], [20, 9]] as const) {
      expect(ids(depthOrder([step, actor(x, z), ledge])), `${x},${z}`).toEqual(['ledge:go-them-re', 'flag:bac-go-them-re', 'hero']);
    }
  });
  it('bậc gờ: người đang trên bậc (kể cả sát mép gờ, z 11,005 < khóa bậc) hay dưới sàn phía nam vẽ sau bậc', () => {
    for (const z of [11.005, 11.6, 12.4, 13.2]) {
      expect(ids(depthOrder([actor(19, z), step, ledge])), String(z)).toEqual(['ledge:go-them-re', 'flag:bac-go-them-re', 'hero']);
    }
  });
  it('bậc gờ: người dưới sàn phía bắc gờ vẽ trước cả khối gờ lẫn bậc', () => {
    expect(ids(depthOrder([step, ledge, actor(19, 6.4)]))).toEqual(['hero', 'ledge:go-them-re', 'flag:bac-go-them-re']);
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
