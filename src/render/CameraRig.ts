import { PerspectiveCamera } from 'three';

export const FOV = 32;
export const PITCH_DEG = 50;
export const DIST_MIN = 14;
export const DIST_MAX = 22;
export const DIST_DEFAULT = 18;
const FOLLOW_K = 8; // 1/s
const ZOOM_K = 10;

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

// Camera 3/4 cố định: nhìn về -z, hạ góc 50°, không xoay. Bám nhân vật bằng nội suy theo thời gian.
export class CameraRig {
  readonly camera = new PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 200);
  private fx = 0;
  private fz = 0;
  private dist = DIST_DEFAULT;
  private targetDist = DIST_DEFAULT;

  constructor(private readonly dom: HTMLElement) {
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('resize', this.onResize);
    this.apply();
  }

  getDistance(): number {
    return this.targetDist;
  }
  setDistance(d: number): void {
    this.targetDist = clampDist(d);
  }

  /** Đặt ngay (khi đổi vùng) không nội suy. */
  snapTo(x: number, z: number): void {
    this.fx = x;
    this.fz = z;
    this.dist = this.targetDist;
    this.apply();
  }

  update(x: number, z: number, dtSec: number): void {
    this.fx = smoothTo(this.fx, x, FOLLOW_K, dtSec);
    this.fz = smoothTo(this.fz, z, FOLLOW_K, dtSec);
    this.dist = smoothTo(this.dist, this.targetDist, ZOOM_K, dtSec);
    this.apply();
  }

  private apply(): void {
    const pitch = (PITCH_DEG * Math.PI) / 180;
    this.camera.position.set(this.fx, Math.sin(pitch) * this.dist, this.fz + Math.cos(pitch) * this.dist);
    this.camera.lookAt(this.fx, 0, this.fz);
    this.camera.updateMatrixWorld();
  }

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.targetDist = clampDist(this.targetDist + Math.sign(e.deltaY) * 1.5);
  };

  private readonly onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  };

  dispose(): void {
    this.dom.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('resize', this.onResize);
  }
}
