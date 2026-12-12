import { OrthographicCamera } from 'three';

// T-101: camera trực giao 3/4 cố định. Hướng nhìn về -z như bản V1 (WASD theo màn hình không đổi),
// hạ góc 30° nên mặt đất co theo chiều sâu đúng 1:2 (sin 30° = 0,5), tức tỉ lệ 2:1 của isometric pixel.
export const PITCH_DEG = 30;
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

export interface PixelFrame {
  /** Phần camera bị làm tròn so với vị trí thật, tính theo texel (phải, lên là dương): khi phóng lên màn, dịch cảnh đúng bằng phần này. */
  shiftX: number;
  shiftY: number;
}

// Camera 3/4 cố định: nhìn về -z, hạ góc 30°, không xoay. Bám nhân vật bằng nội suy theo thời gian.
// Mỗi khung `framePixels` đặt khung nhìn đúng bằng render target độ phân giải thấp và khóa vị trí camera
// vào lưới texel trong mặt phẳng camera; phần lệch trả về để bù khi phóng lên màn (không rung, không nhòe).
export class CameraRig {
  readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, FAR);
  private fx = 0;
  private fz = 0;
  private dist = DIST_DEFAULT;
  private targetDist = DIST_DEFAULT;

  constructor(private readonly dom: HTMLElement) {
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    this.apply(0, 0);
  }

  getDistance(): number {
    return this.targetDist;
  }
  setDistance(d: number): void {
    this.targetDist = clampDist(d);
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
    this.fx = settle(this.fx, x, FOLLOW_K, dtSec);
    this.fz = settle(this.fz, z, FOLLOW_K, dtSec);
    this.dist = settle(this.dist, this.targetDist, ZOOM_K, dtSec);
    this.apply(0, 0);
  }

  /**
   * Đặt khung nhìn cho render target `rtW x rtH` texel, mỗi texel `texel` mét. Khóa camera vào lưới texel.
   * Trục phải của camera là +x, trục lên là (0, cos, -sin); điểm nhìn nằm ở mặt đất (y = 0).
   */
  framePixels(rtW: number, rtH: number, texel: number): PixelFrame {
    const pitch = (PITCH_DEG * Math.PI) / 180;
    const a = this.fx; // tọa độ điểm nhìn theo trục phải
    const b = -this.fz * Math.sin(pitch); // theo trục lên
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
    const p = (PITCH_DEG * Math.PI) / 180;
    const s = Math.sin(p);
    const c = Math.cos(p);
    // điểm nhìn + dịch theo (1,0,0) và (0,c,-s); camera lùi theo (0,s,c)
    const tx = this.fx + da;
    const ty = db * c;
    const tz = this.fz - db * s;
    this.camera.position.set(tx, ty + s * CAM_BACK, tz + c * CAM_BACK);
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
