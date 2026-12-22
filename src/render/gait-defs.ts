// T-152. Nhịp và tư thế đi/chạy/đứng yên đã chọn ở T-151 C: người theo phương án B, pet theo phương án A (T-150).
// Dữ liệu thuần (không import three): thời lượng từng khung (ms) và khóa tư thế (texel) chép từ
// docs/art/proposals/T-150-hoat-anh-di-chuyen (b-khung-nguoi.json, a-khung-pet.json, build_nguoi.py, build_pet.py).
// Hoạt ảnh chỉ phản ánh trạng thái: view chọn dáng (idle/đi/chạy) rồi GaitClock đổi thời gian thành khung.

export type HeroGait = 'idle' | 'di' | 'chay';
export type PetGait = 'idle' | 'di';
export type GaitName = HeroGait;

const BREATH = [120, 100, 90, 70, 60, 60, 60, 70, 80, 90, 110, 110] as const;

export const HERO_GAIT_MS: Readonly<Record<HeroGait, readonly number[]>> = {
  idle: BREATH,
  di: Array.from({ length: 16 }, () => 30),
  chay: [30, 30, 30, 20, 20, 20, 30, 30, 30, 30, 20, 20, 20, 30],
};

export const PET_GAIT_MS: Readonly<Record<PetGait, readonly number[]>> = {
  idle: BREATH,
  di: [40, 40, 40, 30, 30, 40, 40, 40, 40, 40, 40, 30, 30, 40, 40, 40],
};

export const gaitTotalMs = (ms: readonly number[]): number => ms.reduce((a, b) => a + b, 0);

/** Khung ở thời điểm t (ms), quay vòng; t < 0 coi là 0. */
export function loopFrameAt(ms: readonly number[], tMs: number): number {
  const total = gaitTotalMs(ms);
  if (total <= 0) return 0;
  let t = Math.max(0, tMs) % total;
  for (let i = 0; i < ms.length; i++) {
    t -= ms[i] ?? 0;
    if (t < 0) return i;
  }
  return ms.length - 1;
}

/** Thời điểm bắt đầu của khung f (ms). */
export function frameStartMs(ms: readonly number[], f: number): number {
  let t = 0;
  for (let i = 0; i < f && i < ms.length; i++) t += ms[i] ?? 0;
  return t;
}

// ---- Khóa người (phương án B, spring = False). Đơn vị texel; bob dương = thân hạ xuống; swing dương = tay gần đưa tới.
export interface HeroKey {
  bob: number;
  lean: number;
  swing: number;
  farDx: number;
  farLift: number;
  nearDx: number;
  nearLift: number;
}

const hk = (a: readonly number[]): HeroKey => ({
  bob: a[0] ?? 0,
  lean: a[1] ?? 0,
  swing: a[2] ?? 0,
  farDx: a[3] ?? 0,
  farLift: a[4] ?? 0,
  nearDx: a[5] ?? 0,
  nearLift: a[6] ?? 0,
});

export const HERO_KEYS: Readonly<Record<'di' | 'chay', readonly HeroKey[]>> = {
  di: [
    [0, 1, 3, 3, 0, -3, 1],
    [1, 1, 3, 2, 0, -3, 2],
    [1, 1, 2, 1, 0, -2, 3],
    [0, 1, 1, 0, 0, -1, 3],
    [0, 1, 0, -1, 0, 0, 3],
    [0, 1, -1, -2, 0, 1, 2],
    [-1, 1, -2, -3, 0, 2, 2],
    [-1, 1, -3, -3, 0, 3, 1],
    [0, 1, -3, -3, 1, 3, 0],
    [1, 1, -3, -3, 2, 2, 0],
    [1, 1, -2, -2, 3, 1, 0],
    [0, 1, -1, -1, 3, 0, 0],
    [0, 1, 0, 0, 3, -1, 0],
    [0, 1, 1, 1, 2, -2, 0],
    [-1, 1, 2, 2, 2, -3, 0],
    [-1, 1, 3, 3, 1, -3, 0],
  ].map(hk),
  chay: [
    [0, 4, 4, 4, 0, -6, 3],
    [1, 4, 4, 2, 0, -5, 4],
    [1, 4, 3, 0, 0, -3, 5],
    [0, 4, 1, -2, 0, 0, 5],
    [-1, 4, -1, -4, 0, 2, 4],
    [-2, 3, -3, -5, 2, 4, 3],
    [-1, 3, -4, -6, 3, 5, 2],
    [0, 4, -4, -6, 3, 4, 0],
    [1, 4, -4, -5, 4, 2, 0],
    [1, 4, -3, -3, 5, 0, 0],
    [0, 4, -1, 0, 5, -2, 0],
    [-1, 4, 1, 2, 4, -4, 0],
    [-2, 3, 3, 4, 3, -5, 2],
    [-1, 3, 4, 5, 2, -6, 3],
  ].map(hk),
};

export interface HeroIdleKey {
  rise: number;
  wrist: number;
}

/** Đứng yên 12 khung. Khung nghỉ (rise = 0, wrist = 0) chiếm trên nửa chu kỳ để ảnh nghỉ vẫn là ảnh gặp nhiều nhất (e2e t124). */
export const HERO_IDLE_KEYS: readonly HeroIdleKey[] = [
  [0, 0], [0, 0], [0, 0], [1, 1], [1, 1], [1, 1], [0, 0], [0, 0], [-1, 0], [-1, -1], [-1, -1], [0, 0],
].map(([rise, wrist]) => ({ rise: rise ?? 0, wrist: wrist ?? 0 }));

// ---- Đổi texel sang mét/rad trên mô hình 3D (điểm khởi đầu, chỉnh khi so GIF).
export const T_M = 0.057;
export const BOB_M = 0.03;
export const LIFT_M = 0.04;
export const LEAN_RAD = 0.045;
export const ARM_RAD = 0.15;
export const RUN_ARM_BIAS = -0.25;
export const RISE_SY = 0.035;
export const RISE_SH = 0.015;
export const WRIST_RAD = 0.08;

/** Lưu ý artist T-150: dáng chạy Nữ duỗi dài, thu gọn khi dựng. */
export const RUN_TRIM: Readonly<Record<'nam' | 'nu', { stride: number; lean: number }>> = {
  nam: { stride: 1, lean: 1 },
  nu: { stride: 0.8, lean: 0.75 },
};

// ---- Khóa pet (phương án A, strong). Độ lệch so với khung idle 0.
export type PetKeyId = 'nam-o' | 'oc-bac-thang' | 'bo-den' | 'cu-la-ban';
type Channels = Record<string, readonly number[]>;

const twice = (a: readonly number[]): number[] => [...a, ...a];

const footDi = [0, 1, 1, 1, 2, 2, 1, 1, 0, -1, -1, -1, -2, -2, -1, -1];

export const PET_KEYS: Readonly<Record<PetKeyId, Record<PetGait, Channels>>> = {
  'nam-o': {
    di: {
      lift: [0, 0, 0, 0, 0, 1, 2, 3, 4, 4, 3, 2, 1, 0, 0, 0],
      stretch: [0, 0, -1, -2, -1, 0, 1, 1, 0, 0, 0, 1, 1, 0, -1, -1],
      sway: [0, -1, -1, -1, -1, -1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0],
      bead: [4, 3, 2, 2, 3, 4, 5, 6, 7, 8, 9, 9, 8, 7, 6, 5],
    },
    idle: {
      stretch: [0, 0, 0, -1, -2, -1, 0, 1, 1, 1, 0, 0],
      sway: [0, 0, -1, -1, -1, 0, 0, 0, 1, 1, 1, 0],
      bead: [4, 3, 2, 3, 4, 5, 6, 7, 8, 9, 7, 5],
    },
  },
  'oc-bac-thang': {
    di: {
      reach: [0, 0, 0, 0, 1, 1, 2, 2, 2, 2, 2, 1, 1, 1, 0, 0],
      tail: [1, 1, 0, 0, -1, -1, -1, -1, 0, 0, 1, 1, 2, 2, 2, 1],
      shell: [0, 0, -1, -1, -1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0],
      rise: [0, 1, 1, 1, 0, 0, 0, -1, -1, 0, 0, 0, 0, 1, 1, 1],
      feel: [0, 1, 2, 1, 0, -1, -2, -1, 0, 1, 2, 1, 0, -1, -2, -1],
    },
    idle: {
      shell: [0, 0, 0, -1, -1, -1, 0, 0, 0, 1, 1, 1],
      rise: [0, 0, 0, -1, -1, 0, 0, 1, 1, 1, 1, 0],
      feel: [0, 1, 2, 1, 0, -1, -2, -1, 0, 1, 2, 1],
    },
  },
  'bo-den': {
    di: {
      lift: [3, 3, 2, 2, 2, 3, 4, 5, 6, 6, 6, 5, 4, 4, 4, 3],
      beat: twice([1, 0, 1, 2, 3, 4, 3, 2]),
      pulse: [1, 1, 0, 0, 0, 0, 1, 2, 2, 2, 3, 3, 3, 2, 2, 1],
    },
    idle: {
      lift: [3, 3, 2, 2, 2, 3, 4, 5, 5, 5, 4, 4],
      beat: twice([1, 0, 1, 3, 4, 3]),
      pulse: [1, 1, 0, 0, 0, 1, 2, 2, 3, 3, 2, 2],
    },
  },
  'cu-la-ban': {
    di: {
      lift: [0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0],
      bob: [0, -1, -1, 0, 1, 1, 0, 0, 0, -1, -1, 0, 1, 1, 0, 0],
      turn: [0, 0, 1, 1, 1, 1, 1, 0, 0, 0, -1, -1, -1, -1, -1, 0],
      fan: [0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0],
      foot: footDi,
      needle: footDi,
      tilt: [0, 1, 1, 0, 0, -1, -1, 0, 0, -1, -1, 0, 0, 1, 1, 0],
    },
    idle: {
      bob: [0, 0, 0, 0, -1, -1, 0, 0, 0, 1, 1, 0],
      turn: [0, 0, -1, -1, -1, 0, 0, 1, 1, 1, 0, 0],
      fan: [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0],
      needle: [0, -1, -2, -2, -1, 0, 1, 2, 2, 1, 1, 0],
      tilt: [0, -1, -1, 0, 0, 1, 0, 1, 0, 0, 1, 1],
    },
  },
};

/** Giá trị kênh ở khung f (0 nếu thiếu kênh). */
export function petKey(id: string, gait: PetGait, ch: string, f: number): number {
  const k = (PET_KEYS as Record<string, Record<PetGait, Channels> | undefined>)[id];
  return k?.[gait][ch]?.[f] ?? 0;
}

// ---- Đồng hồ khung (thuần).
export interface GaitSample<G extends string = HeroGait> {
  gait: G;
  frame: number;
}

export class GaitClock<G extends string> {
  private t = 0;
  private cur: G | null = null;
  /** Ghim khung (e2e); null = chạy theo thời gian. */
  pin: number | null = null;

  constructor(private readonly tables: Readonly<Record<G, readonly number[]>>) {}

  get current(): G | null {
    return this.cur;
  }

  tick(dtMs: number, gait: G | null): GaitSample<G> | null {
    const dt = Math.max(0, dtMs);
    if (gait === null) {
      this.cur = null;
      this.t = 0;
      return null;
    }
    const prev = this.cur;
    if (prev === gait) this.t += dt;
    else if (prev !== null && prev !== ('idle' as string) && gait !== ('idle' as string)) {
      // di <-> chay: giữ tỉ lệ pha để chân không giật.
      const oldTotal = gaitTotalMs(this.tables[prev]);
      const newTotal = gaitTotalMs(this.tables[gait]);
      this.t = ((this.t % oldTotal) / oldTotal) * newTotal + dt;
    } else this.t = gait === ('idle' as string) ? 0 : dt; // vào idle: khung 0 (tư thế nghỉ); từ nghỉ/null vào đi/chạy: bắt đầu từ 0
    this.cur = gait;
    const ms = this.tables[gait];
    const frame = this.pin !== null ? Math.min(Math.max(0, this.pin), ms.length - 1) : loopFrameAt(ms, this.t);
    return { gait, frame };
  }
}
