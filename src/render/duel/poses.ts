import type { Facing, Pose } from './sprites';

// T-159. Tư thế theo thời gian. `a`: đang tụ lực hoặc ra đòn (0..1), `hurt`: đang trúng đòn (0..1).
type PoseFn = (t: number, a: number, hurt: number) => Pose;

const cuSau: PoseFn = (t, a, hurt) => {
  const b = Math.sin(t * 2.7);
  const w = Math.sin(t * 2.7 - 0.7);
  return {
    body: [b * 0.6], tail: [w * 2.2 - a * 8], head: [-3 + Math.sin(t * 1.4) * 2.2 + a * 7 - hurt * 12, a * 22 - hurt * 20, b * 4],
    ruff: [b * 0.8 + a * 3, a * 8, b * 3], wl: [w * 4 + a * 46 + hurt * 14, 0, -a * 10, 1 + a * 0.06, 1], wr: [-w * 3 - a * 38 - hurt * 10],
    vanh: [0, 0, Math.sin(t * 2) * 12], kim: [18 + Math.sin(t * 1.9) * 16 + a * a * 1400, 0, Math.sin(t * 2) * 12],
  };
};
const cuTruoc: PoseFn = (t, a, hurt) => {
  const b = Math.sin(t * 2.7);
  const w = Math.sin(t * 2.7 - 0.7);
  return {
    body: [b * 0.6], tail: [w * 2 + a * 6], head: [Math.sin(t * 1.4) * 2 - a * 5 + hurt * 11, -a * 12 + hurt * 20, b * 4],
    ruff: [b * 0.8], spin: [Math.sin(t * 1.9) * 12 + a * a * 720], wl: [w * 5 + a * 40 - hurt * 12], wr: [-w * 5 - a * 40 + hurt * 12],
  };
};
const boTruoc: PoseFn = (t, a, hurt) => {
  const b = Math.sin(t * 3);
  const f = Math.sin(t * 58);
  return {
    mr: [f * 9], ml: [-f * 9], sr: [b * 2.5 + a * 6 + hurt * 10], sl: [-b * 2.5 - a * 6 - hurt * 10], tail: [b * 2 - a * 5],
    lamp: [b * 4 - a * 16, b * 3 - a * 34, a * 34], glow: [0, b * 3 - a * 34, a * 34, 1 + a * 0.35 + b * 0.05, 1 + a * 0.35 + b * 0.05],
    legs: [b * 3 + hurt * 14], body: [b * 0.8], head: [-b * 1.6 - a * 5 + hurt * 12, -a * 8 + hurt * 26, b * 4 + a * 6],
  };
};
const boSau: PoseFn = (t, a, hurt) => {
  const b = Math.sin(t * 3);
  const f = Math.sin(t * 58);
  return {
    mr: [f * 9], ml: [-f * 9], sr: [b * 2 + a * 8 + hurt * 8], sl: [-b * 2 - a * 8 - hurt * 8], tail: [-b * 2 + a * 6],
    lamp: [-b * 4 + a * 14, a * 30, a * 10], glow: [0, a * 30, a * 10, 1 + a * 0.4 + b * 0.05, 1 + a * 0.4 + b * 0.05],
    legs: [b * 3 - hurt * 10], body: [b * 0.6], head: [b * 1.6 + a * 6 - hurt * 12, a * 14 - hurt * 18, b * 4],
  };
};
const nam = (dir: 1 | -1): PoseFn => (t, a, hurt) => {
  const b = Math.sin(t * 2.5);
  return {
    body: [0, 0, 0, 1 + b * 0.008, 1 - b * 0.008], quill: [dir * (b * 1.1 - hurt * 4), 0, 0, 1 + hurt * 0.05, 1 + a * 0.06],
    face: [dir * (b * 1.4 - hurt * 8 + a * 4), dir * (a * 16 - hurt * 26), b * 3], leaf: [dir * b * 1.2, 0, b * 2],
    cap: [dir * (b * 1.7 - hurt * 6 + a * 6), 0, b * 5 - a * 18], drop: [dir * (b * 3.4 - hurt * 10), 0, b * 5 - a * 18],
  };
};
const oc = (dir: 1 | -1): PoseFn => (t, a, hurt) => {
  const b = Math.sin(t * 2.2);
  return {
    foot: [0, 0, 0, 1 + b * 0.012, 1], shell: [dir * (a * 5 - hurt * 4), 0, b * 3 - a * 8],
    head: [dir * (b * 1.8 + a * 6 - hurt * 9), dir * (a * 26 - hurt * 26), b * 4],
    stalk: [dir * (Math.sin(t * 2.2 - 0.8) * 4 + a * 10 - hurt * 18), dir * (a * 26 - hurt * 26), b * 4],
  };
};
const loi: PoseFn = (t, a, hurt) => {
  const b = Math.sin(t * 2);
  const s = 1 + b * 0.02 + a * 0.08;
  return { back: [b * 2 + a * 12, 0, b * 8 - a * 10, s, s], core: [hurt * 8, hurt * 18, b * 9 - a * 12, s, s], root: [b * 0.8 - hurt * 3] };
};
const boss: PoseFn = (t, a, hurt) => {
  const b = Math.sin(t * 1.7);
  const c = Math.sin(t * 1.7 - 0.8);
  return {
    crown: [b * 1.4 + hurt * 6, 0, c * 5 - a * 14, 1, 1 + a * 0.06], legs: [0], al: [c * 3 + a * 26 - hurt * 8, 0, -a * 18], ar: [-c * 3 - a * 26 + hurt * 8, 0, -a * 18],
    body: [0, 0, b * 3, 1 + b * 0.008, 1 - b * 0.008], head: [b * 1.6 - a * 4 + hurt * 9, hurt * 20, b * 5 + a * 10],
  };
};

const POSES: Readonly<Record<string, PoseFn>> = {
  'cu-la-ban/sau': cuSau, 'cu-la-ban/truoc': cuTruoc, 'bo-den/sau': boSau, 'bo-den/truoc': boTruoc,
  'nam-o/sau': nam(1), 'nam-o/truoc': nam(-1), 'oc-bac-thang/sau': oc(1), 'oc-bac-thang/truoc': oc(-1),
  'loi-gai/truoc': loi, 'me-re-nguoc/truoc': boss,
};

export const poseOf = (speciesId: string, facing: Facing, t: number, a: number, hurt: number): Pose =>
  POSES[`${speciesId}/${facing}`]?.(t, a, hurt) ?? {};
