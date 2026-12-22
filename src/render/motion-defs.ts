// T-124. Khung chuyển động T-104 B "Chắc gọn" (docs/art/proposals/T-104-khung-chuyen-dong/b-khung.json), dùng cho nhân vật
// (nam, nữ) và pet. Game dựng mô hình 3D nên không nạp sheet: thời lượng từng khung lấy từ file này (test đối chiếu b-khung.json),
// tư thế từng khung là khóa tư thế (stepped, giữ nguyên trong khung) bám nhịp sheet. Chạy theo ms nên không phụ thuộc FPS.
// Thuần dữ liệu và hàm, không import engine.

// Lưu ý (T-152): nhịp 'idle' của MotionRig không còn chạy ở runtime; đứng yên do gait-defs.ts và GaitClock đảm nhiệm.
// Bảng idle bên dưới chỉ còn để test T-104 cũ đối chiếu (idle runtime đã chuyển sang bảng PET_GAIT_MS/HERO_GAIT_MS trong gait-defs.ts).
// GAIT_RATE (nhịp 480 ms của T-104 B) chỉ test dùng; PetView không còn re-export.
export type MotionAction = 'idle' | 'di' | 'danh' | 'bi-danh' | 'guc';
export type OneShotAction = 'danh' | 'bi-danh' | 'guc';

export interface MotionDef {
  loop: boolean;
  /** ms từng khung, theo thứ tự cột của sheet. */
  frames: readonly number[];
  /** Khung chạm (chỉ Đánh): VFX và rung của bên bị đánh phát đúng lúc khung này bắt đầu. */
  hitFrame?: number;
}

export const MOTION: Readonly<Record<MotionAction, MotionDef>> = {
  idle: { loop: true, frames: [380, 180, 240, 220] },
  di: { loop: true, frames: [150, 90, 150, 90] },
  danh: { loop: false, frames: [140, 60, 130, 120], hitFrame: 1 },
  'bi-danh': { loop: false, frames: [60, 140, 100, 120] },
  guc: { loop: false, frames: [140, 90, 80, 480] },
};

export const motionTotalMs = (a: MotionAction): number => MOTION[a].frames.reduce((s, x) => s + x, 0);

/** ms từ đầu động tác tới lúc khung chạm bắt đầu; 0 nếu động tác không có khung chạm. */
export function motionHitMs(a: MotionAction): number {
  const d = MOTION[a];
  return d.hitFrame === undefined ? 0 : d.frames.slice(0, d.hitFrame).reduce((s, x) => s + x, 0);
}

/** Một vòng đi (rad/s): bốn khung của "Đi" là một chu kỳ chân trái-phải. */
export const GAIT_RATE = (2 * Math.PI) / (motionTotalMs('di') / 1000);

/** Thuần: khung đang chiếu tại `tMs`. Động tác lặp thì quay vòng; một lần thì giữ khung cuối và báo `done`. */
export function motionFrameAt(a: MotionAction, tMs: number): { frame: number; done: boolean } {
  const d = MOTION[a];
  const total = motionTotalMs(a);
  const t = Math.max(0, tMs);
  const done = !d.loop && t >= total;
  let rest = d.loop ? t % total : Math.min(t, total - 1e-6);
  for (let i = 0; i < d.frames.length; i++) {
    if (rest < d.frames[i]!) return { frame: i, done };
    rest -= d.frames[i]!;
  }
  return { frame: d.frames.length - 1, done };
}

// ---- Tư thế từng khung ----

/** Chi/đơn vị hoạt ảnh (nhóm mesh đã gộp): xoay quanh x/z, co dọc, dịch dọc, so với tư thế nghỉ. */
export interface UnitPose {
  rx?: number;
  rz?: number;
  sy?: number;
  dy?: number;
}

/** Tư thế cả thân: dịch theo hướng nhìn (m, âm = lùi), nâng (m), ngả tới trước (rad, âm = ngả ra sau), nghiêng sang bên, co dọc/ngang. */
export interface MotionPose {
  fwd?: number;
  y?: number;
  pitch?: number;
  roll?: number;
  sy?: number;
  sh?: number;
  units?: Readonly<Record<string, UnitPose>>;
}

/** Loại khung xương: nhân vật (có tay), pet thường, Ốc (có vỏ và râu để thụt vào). */
export type RigKind = 'hero' | 'pet' | 'oc';

const R = { armR: 'armR', armL: 'armL' } as const;

type Table = Readonly<Record<OneShotAction | 'idle', readonly MotionPose[]>>;

// 1 texel cảnh ~0,057 m (T-111): dịch khoảng 2 đến 4 texel mỗi khung, giữ silhouette ổn định như sheet B.
const IDLE: readonly MotionPose[] = [{}, { sy: 0.965, sh: 1.015 }, {}, { sy: 1.03, sh: 0.99 }];

const HERO: Table = {
  idle: IDLE,
  // Dồn lực (tay phải kéo ra sau) -> chạm (vung tay tới, bước tới) -> theo đà -> thu về.
  danh: [
    { fwd: -0.05, pitch: -0.1, sy: 0.98, units: { [R.armR]: { rx: 1.0 }, [R.armL]: { rx: -0.2 } } },
    { fwd: 0.18, pitch: 0.24, units: { [R.armR]: { rx: -1.7 }, [R.armL]: { rx: 0.4 } } },
    { fwd: 0.1, pitch: 0.12, units: { [R.armR]: { rx: -1.0 } } },
    { fwd: 0.03, pitch: 0.03, units: { [R.armR]: { rx: -0.3 } } },
  ],
  'bi-danh': [
    { fwd: -0.1, pitch: -0.18, sy: 0.95, units: { [R.armR]: { rx: 0.5 }, [R.armL]: { rx: 0.5 } } },
    { fwd: -0.14, pitch: -0.3, roll: 0.12, units: { [R.armR]: { rx: 0.7 }, [R.armL]: { rx: 0.7 } } },
    { fwd: -0.06, pitch: -0.12, roll: 0.06 },
    { fwd: -0.02, pitch: -0.04 },
  ],
  // Ngả ra sau rồi nằm ngửa (tâm xoay ở chân nên nâng lên để thân không lún xuống đất).
  guc: [
    { fwd: -0.12, y: 0.04, pitch: -0.3, units: { [R.armR]: { rx: 0.8 }, [R.armL]: { rx: 0.8 } } },
    { fwd: -0.24, y: 0.1, pitch: -0.75, units: { [R.armR]: { rx: 0.5 }, [R.armL]: { rx: 0.5 } } },
    { fwd: -0.4, y: 0.17, pitch: -1.2, units: { [R.armR]: { rx: 0.2 }, [R.armL]: { rx: 0.2 } } },
    { fwd: -0.5, y: 0.2, pitch: -1.5, units: { [R.armR]: { rx: 0 }, [R.armL]: { rx: 0 } } },
  ],
};

const PET: Table = {
  idle: IDLE,
  // Nén xuống rồi lao húc tới.
  danh: [
    { fwd: -0.06, pitch: -0.12, sy: 0.94, sh: 1.04 },
    { fwd: 0.2, pitch: 0.22, sy: 1.04, sh: 0.97 },
    { fwd: 0.1, pitch: 0.1 },
    { fwd: 0.03, pitch: 0.03 },
  ],
  'bi-danh': [
    { fwd: -0.1, pitch: -0.2, sy: 0.93, sh: 1.05 },
    { fwd: -0.16, pitch: -0.32, roll: 0.14 },
    { fwd: -0.07, pitch: -0.12, roll: 0.06 },
    { fwd: -0.02, pitch: -0.04 },
  ],
  // Giật nảy rồi xẹp xuống. Cảnh trận tự đặt thêm góc ngã của cả nhóm khi gục nên khung này chỉ nhún.
  guc: [
    { fwd: -0.1, y: 0.05, pitch: -0.25 },
    { fwd: -0.14, pitch: -0.15, sy: 0.92, sh: 1.04 },
    { fwd: -0.06, sy: 0.88, sh: 1.07 },
    { sy: 0.9, sh: 1.06 },
  ],
};


const OC: Table = {
  idle: IDLE,
  danh: PET.danh,
  'bi-danh': PET['bi-danh'],
  // Thụt vào vỏ thay vì lật ngang: râu co lại, vỏ hạ xuống và nghiêng nhẹ, cả thân thấp dần.
  guc: [
    { y: 0.04, pitch: -0.2, units: { ant0: { rx: -0.6 }, ant1: { rx: -0.6 } } },
    { pitch: -0.08, sy: 0.92, sh: 1.03, units: { ant0: { sy: 0.5 }, ant1: { sy: 0.5 }, shell: { dy: -0.03 } } },
    { sy: 0.84, sh: 1.06, units: { ant0: { sy: 0.2 }, ant1: { sy: 0.2 }, shell: { dy: -0.06, rz: 0.1 } } },
    { sy: 0.8, sh: 1.08, units: { ant0: { sy: 0.05 }, ant1: { sy: 0.05 }, shell: { dy: -0.08, rz: 0.14 } } },
  ],
};

export const MOTION_POSES: Readonly<Record<RigKind, Table>> = { hero: HERO, pet: PET, oc: OC };

/** Loại khung xương theo mã loài (pet) hoặc 'nam'/'nu' (nhân vật). */
export function rigKindOf(id: string): RigKind {
  if (id === 'nam' || id === 'nu') return 'hero';
  return id === 'oc-bac-thang' ? 'oc' : 'pet';
}

/** Tư thế tại thời điểm `tMs` của một động tác. */
export function poseAt(kind: RigKind, a: OneShotAction | 'idle', tMs: number): MotionPose {
  return MOTION_POSES[kind][a][motionFrameAt(a, tMs).frame] ?? {};
}
