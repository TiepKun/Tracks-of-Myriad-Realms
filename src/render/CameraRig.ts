import { OrthographicCamera } from 'three';

// T-101/T-109: camera trực giao cố định. Xoay (yaw) 45° quanh trục y và hạ (pitch) 30°: mặt đất ra lưới
// hình thoi, mỗi mét theo x hay z lên màn sin 30° x 0,707 so với 0,707 sang ngang, tức tỉ lệ 2:1 của isometric pixel.
// Yaw 0 là camera ở +z nhìn về -z (bản T-101). Yaw dương quay camera sang phía +x: camera ở (+x, +z) nhìn về (-x, -z),
// trục +x của thế giới đi xuống-phải trên màn, trục +z đi xuống-trái, "bắc" (-z) đi lên-phải.
export const PITCH_DEG = 30;
export const YAW_DEG = 45;
export const DIST_MIN = 14;
export const DIST_MAX = 22;
export const DIST_DEFAULT = 18;
/** Chiều cao khung nhìn (mét, trong mặt phẳng camera) trên mỗi mét "khoảng cách zoom". 18 m -> 10,3 m cao, 18,3 m rộng ở 16:9, bằng bề ngang của camera phối cảnh cũ. */
export const VIEW_PER_DIST = 0.572;
/** Khoảng đặt camera tính từ điểm nhìn (không ảnh hưởng độ lớn với camera trực giao, chỉ cần đủ xa để không cắt vật). */
const CAM_BACK = 40;
const FAR = 120;
const FOLLOW_K = 8; // 1/s
const ZOOM_K = 10;
const SHOT_K = 7; // camera sân trận nhìn nghiêng lia êm hơn
const SETTLE_EPS = 1e-3; // m: gần tới đích thì dừng hẳn để khung hình đứng yên

/** Hệ số nội suy không phụ thuộc FPS. */
export function followAlpha(k: number, dtSec: number): number {
  return 1 - Math.exp(-k * Math.max(0, dtSec));
}
export function smoothTo(cur: number, target: number, k: number, dtSec: number): number {
  return cur + (target - cur) * followAlpha(k, dtSec);
}
export function clampDist(d: number): number {
  return Math.max(DIST_MIN, Math.min(DIST_MAX, d));
}

/** Nội suy rồi dừng hẳn khi đã rất gần đích (tránh dao động dưới texel làm khung hình nhấp nháy). */
function settle(cur: number, target: number, k: number, dtSec: number): number {
  const v = smoothTo(cur, target, k, dtSec);
  return Math.abs(target - v) < SETTLE_EPS ? target : v;
}

/** Làm tròn `v` về bội số của `step`. Trả về phần dịch cần cộng vào `v` để khớp lưới. */
export function snapDelta(v: number, step: number): number {
  return step > 0 ? Math.round(v / step) * step - v : 0;
}

/** Chiều cao khung nhìn (mét) ứng với khoảng cách zoom. */
export function viewHeightFor(dist: number): number {
  return dist * VIEW_PER_DIST;
}

export interface Vec2Like {
  x: number;
  z: number;
}

/** Thuần: hướng ngang (đơn vị) trên mặt đất của trục phải màn, trục "lên" màn (xa camera) và hướng về phía camera, theo yaw (rad). */
export function cameraBasis(yaw: number): { right: Vec2Like; forward: Vec2Like; back: Vec2Like } {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return { right: { x: c, z: -s }, forward: { x: -s, z: -c }, back: { x: s, z: c } };
}

/** Thuần: hướng ngang (đơn vị) từ cảnh về phía mặt trời. Sáng từ trên-trái màn: hết bên trái, hơi lệch về phía xa camera. */
export function sunHorizontal(yaw: number): Vec2Like {
  const { right, forward } = cameraBasis(yaw);
  const x = -right.x + 0.3 * forward.x;
  const z = -right.z + 0.3 * forward.z;
  const len = Math.hypot(x, z);
  return { x: x / len, z: z / len };
}

export interface PixelFrame {
  /** Phần camera bị làm tròn so với vị trí thật, tính theo texel (phải, lên là dương): khi phóng lên màn, dịch cảnh đúng bằng phần này. */
  shiftX: number;
  shiftY: number;
}

// Camera cố định (yaw 45°, hạ 30°), không xoay khi chơi. Bám nhân vật bằng nội suy theo thời gian.
// Mỗi khung `framePixels` đặt khung nhìn đúng bằng render target độ phân giải thấp và khóa vị trí camera
// vào lưới texel trong mặt phẳng camera; phần lệch trả về để bù khi phóng lên màn (không rung, không nhòe).
export class CameraRig {
  readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, FAR);
  private fx = 0;
  private fz = 0;
  private dist = DIST_DEFAULT;
  private targetDist = DIST_DEFAULT;
  /** T-156. Góc hạ và khoảng cách riêng của sân trận nhìn nghiêng; null là camera khám phá. */
  private shot: { pitchDeg: number; dist: number } | null = null;
  private pitchDeg = PITCH_DEG;
  /** Yaw của camera (rad), cố định. Lớp game dùng để đổi hướng phím theo màn hình sang hướng thế giới. */
  readonly yaw: number;

  constructor(
    private readonly dom: HTMLElement,
    yawDeg: number = YAW_DEG,
  ) {
    this.yaw = (yawDeg * Math.PI) / 180;
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    this.apply(0, 0);
  }

  getDistance(): number {
    return this.targetDist;
  }
  setDistance(d: number): void {
    this.targetDist = clampDist(d);
  }
  setShot(shot: { pitchDeg: number; dist: number } | null): void {
    this.shot = shot;
  }
  /** Chiều cao khung nhìn hiện tại (mét), đã làm mượt zoom. */
  viewHeight(): number {
    return viewHeightFor(this.dist);
  }

  /** Đặt ngay (khi đổi vùng) không nội suy. */
  snapTo(x: number, z: number): void {
    this.fx = x;
    this.fz = z;
    this.dist = this.targetDist;
    this.apply(0, 0);
  }

  update(x: number, z: number, dtSec: number): void {
    const k = this.shot ? SHOT_K : FOLLOW_K;
    this.fx = settle(this.fx, x, k, dtSec);
    this.fz = settle(this.fz, z, k, dtSec);
    this.dist = settle(this.dist, this.shot?.dist ?? this.targetDist, this.shot ? SHOT_K : ZOOM_K, dtSec);
    this.pitchDeg = settle(this.pitchDeg, this.shot?.pitchDeg ?? PITCH_DEG, ZOOM_K, dtSec);
    this.apply(0, 0);
  }

  /**
   * Đặt khung nhìn cho render target `rtW x rtH` texel, mỗi texel `texel` mét. Khóa camera vào lưới texel.
   * Trục phải của camera là `right` (ngang), trục lên là `forward * sin(pitch) + y * cos(pitch)`; điểm nhìn nằm ở mặt đất (y = 0).
   */
  framePixels(rtW: number, rtH: number, texel: number): PixelFrame {
    const pitch = (this.pitchDeg * Math.PI) / 180;
    const { right, forward } = cameraBasis(this.yaw);
    const a = this.fx * right.x + this.fz * right.z; // tọa độ điểm nhìn theo trục phải
    const b = (this.fx * forward.x + this.fz * forward.z) * Math.sin(pitch); // theo trục lên
    const da = snapDelta(a, texel);
    const db = snapDelta(b, texel);
    const cam = this.camera;
    cam.left = (-rtW * texel) / 2;
    cam.right = (rtW * texel) / 2;
    cam.top = (rtH * texel) / 2;
    cam.bottom = (-rtH * texel) / 2;
    cam.updateProjectionMatrix();
    this.apply(da, db);
    return { shiftX: da / texel, shiftY: db / texel };
  }

  /** `da`, `db`: dịch camera theo trục phải và trục lên của camera. */
  private apply(da: number, db: number): void {
    const p = (this.pitchDeg * Math.PI) / 180;
    const s = Math.sin(p);
    const c = Math.cos(p);
    const { right, forward, back } = cameraBasis(this.yaw);
    // điểm nhìn + dịch theo `right` và `forward*s + y*c`; camera lùi theo `back*c + y*s`
    const tx = this.fx + da * right.x + db * s * forward.x;
    const ty = db * c;
    const tz = this.fz + da * right.z + db * s * forward.z;
    this.camera.position.set(tx + c * CAM_BACK * back.x, ty + s * CAM_BACK, tz + c * CAM_BACK * back.z);
    this.camera.lookAt(tx, ty, tz);
    this.camera.updateMatrixWorld();
  }

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.targetDist = clampDist(this.targetDist + Math.sign(e.deltaY) * 1.5);
  };

  dispose(): void {
    this.dom.removeEventListener('wheel', this.onWheel);
  }
}
