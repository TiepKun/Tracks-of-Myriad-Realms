import type { Facing, Pose } from './rig';

// T-163. Tư thế theo thời gian, đơn vị texel và độ. `a`: đang tụ lực hoặc ra đòn (-1..1), `hurt`: đang trúng đòn (0..1).
type PoseFn = (t: number, a: number, hurt: number) => Pose;

/** Cú nhìn từ sau lưng: cánh vỗ cong từng cột, đầu nhún trễ nhịp. */
const cuSau: PoseFn = (t, a, hurt) => {
  const flap = Math.sin(t * 5.6);
  const lift = flap * 6 - a * 30 + hurt * 10;
  const wing = { bend: [lift, Math.abs(a)] as const, dy: -flap * 1.6 - a * 3 };
  return {
    wl: wing, wr: wing, body: { dy: wing.dy },
    head: { dx: a * 2 - hurt * 3, dy: wing.dy + Math.sin(t * 5.6 - 0.9) * 1.4 - a * 4 + hurt * 4 },
  };
};
const cuTruoc: PoseFn = (t, a, hurt) => {
  const b = Math.sin(t * 4.2);
  const w = Math.sin(t * 4.2 - 0.7);
  return {
    tail: { rot: w * 3 + a * 8 }, head: { rot: Math.sin(t * 1.4) * 2 - a * 6 + hurt * 11, dx: -a * 2 + hurt * 3, dy: b * 1.2 },
    ruff: { dy: b * 0.7 }, spin: { rot: Math.sin(t * 1.9) * 12 + a * a * 720 }, wl: { rot: w * 8 + a * 40 - hurt * 12 }, wr: { rot: -w * 8 - a * 40 + hurt * 12 },
  };
};
/** Bọ Đèn tách từ ảnh gốc: cánh rung nhanh, đèn và râu nhấp nhô, chân đung đưa. */
const boTruoc: PoseFn = (t, a, hurt) => ({
  legs: { hx: Math.sin(t * 4 + 1) * 0.1 + hurt * 0.25 }, ear: { dx: Math.sin(t * 4 + 2) * 0.8, hx: Math.sin(t * 3) * 0.06 - hurt * 0.2 },
  wing: { vy: (Math.sin(t * 38) * 2.6) / 34 }, lamp: { dy: Math.sin(t * 4) * 1.5 - a * 3, dx: a * 2 }, main: {},
});
const boSau: PoseFn = (t, a, hurt) => {
  const b = Math.sin(t * 3);
  const f = Math.sin(t * 38);
  return {
    mr: { rot: f * 9 }, ml: { rot: -f * 9 }, sr: { rot: b * 2 + a * 9 + hurt * 8 }, sl: { rot: -b * 2 - a * 9 - hurt * 8 }, tail: { rot: -b * 3 + a * 6 },
    lamp: { rot: -b * 4 + a * 14, dx: a * 5, dy: a * 2 }, legs: { rot: b * 3 - hurt * 10 }, head: { rot: b * 1.6 + a * 6 - hurt * 12, dx: a * 3 - hurt * 4, dy: b * 1.2 },
    ruff: { dy: b * 0.7 },
  };
};
const nam = (dir: 1 | -1): PoseFn => (t, a, hurt) => {
  const b = Math.sin(t * 3);
  const cap = { rot: dir * (b * 1.8 - hurt * 6 + a * 6), dy: b * 1.6 - a * 4 + hurt * 3 };
  return {
    body: { dy: b * 0.5 }, quill: { rot: dir * (b * 1.4 - hurt * 4), dy: b * 0.5 }, face: { rot: dir * (b * 1.4 - hurt * 8 + a * 4), dx: dir * (a * 3 - hurt * 4), dy: b * 0.8 },
    leaf: { rot: dir * b * 1.2, dy: b * 0.8 }, cap, drop: { ...cap, rot: dir * (b * 3.4 - hurt * 10) },
  };
};
const oc = (dir: 1 | -1): PoseFn => (t, a, hurt) => {
  const b = Math.sin(t * 2.6);
  const reach = dir * (a * 5 - hurt * 5);
  return {
    foot: { hx: b * 0.03 }, shell: { rot: dir * (a * 5 - hurt * 4), dy: b * 1.2 - a * 2 }, head: { rot: dir * (b * 2 + a * 6 - hurt * 9), dx: reach, dy: b * 1.4 },
    stalk: { rot: dir * (Math.sin(t * 2.6 - 0.8) * 5 + a * 10 - hurt * 18), dx: reach, dy: b * 1.4 },
  };
};
const loi: PoseFn = (t, a, hurt) => {
  const b = Math.sin(t * 2.4);
  return { back: { rot: b * 4 + a * 14, dy: b * 1.6 - a * 2 }, core: { rot: hurt * 8, dx: hurt * 3, dy: b * 1.8 - a * 3 }, root: { rot: b * 1.2 - hurt * 3 } };
};
const boss: PoseFn = (t, a, hurt) => {
  const b = Math.sin(t * 2);
  const c = Math.sin(t * 2 - 0.8);
  return {
    crown: { rot: b * 1.6 + hurt * 6, dy: c * 1.3 - a * 3 }, al: { rot: c * 3.5 + a * 26 - hurt * 8, dy: b - a * 3 }, ar: { rot: -c * 3.5 - a * 26 + hurt * 8, dy: b - a * 3 },
    body: { dy: b * 0.8 }, head: { rot: b * 1.8 - a * 4 + hurt * 9, dx: hurt * 3, dy: b * 1.2 + a * 2 },
  };
};

const POSES: Readonly<Record<string, PoseFn>> = {
  'cu-la-ban/sau': cuSau, 'cu-la-ban/truoc': cuTruoc, 'bo-den/sau': boSau, 'bo-den/truoc': boTruoc,
  'nam-o/sau': nam(1), 'nam-o/truoc': nam(-1), 'oc-bac-thang/sau': oc(1), 'oc-bac-thang/truoc': oc(-1),
  'loi-gai/truoc': loi, 'me-re-nguoc/truoc': boss,
};

export const poseOf = (speciesId: string, facing: Facing, t: number, a: number, hurt: number): Pose =>
  POSES[`${speciesId}/${facing}`]?.(t, a, hurt) ?? {};
