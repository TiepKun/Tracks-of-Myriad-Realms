import { Group } from 'three';
import { AssetCache } from '../AssetCache';
import { PetParts } from './PetModel';
import type { PetPose } from './PetModel';
import { builderFor } from './species';

/** Nhịp bước: rad/s khi đi. Chạy theo thời gian thật nên không phụ thuộc FPS. */
export const GAIT_RATE = 10;
/** Tốc độ vào/ra nhịp bước (1/s). Dừng hẳn (amp = 0) khi đã đủ nhỏ để hai khung đứng yên giống hệt nhau. */
const AMP_K = 14;
const AMP_EPS = 0.02;

/** Thuần: cập nhật biên độ bước về đích, trả đúng 0 khi gần 0. */
export function stepAmp(amp: number, moving: boolean, dt: number): number {
  const target = moving ? 1 : 0;
  const next = amp + (target - amp) * (1 - Math.exp(-AMP_K * Math.max(0, dt)));
  return !moving && next < AMP_EPS ? 0 : Math.min(1, next);
}

/**
 * T-111. Một pet trong cảnh 3D (pet đi theo, sau này cả pet hoang/điểm gặp).
 * group (vị trí) > bob (không xoay) > body (xoay theo hướng). Đứng yên = tư thế nghỉ cố định, không nhún.
 */
export class PetView {
  readonly group = new Group();
  private readonly bob = new Group();
  private readonly body = new Group();
  private readonly parts: PetParts;
  private readonly pose: PetPose;
  private phase = 0;
  private amp = 0;
  private disposed = false;

  constructor(
    private readonly cache: AssetCache,
    readonly speciesId: string,
  ) {
    this.group.name = `pet:${speciesId}`;
    this.body.rotation.order = 'YXZ'; // quay hướng trước rồi lắc nghiêng
    this.bob.add(this.body);
    this.group.add(this.bob);
    this.parts = new PetParts(cache, this.body, this.bob);
    this.pose = builderFor(speciesId)(this.parts, this.bob);
    this.group.traverse((o) => {
      const m = o as { isMesh?: boolean; castShadow: boolean; material?: { transparent?: boolean } };
      if (m.isMesh) m.castShadow = !m.material?.transparent;
    });
    this.pose(0, 0);
  }

  update(x: number, z: number, facing: number, dt: number, moving: boolean): void {
    this.amp = stepAmp(this.amp, moving, dt);
    if (this.amp > 0) this.phase += dt * GAIT_RATE;
    this.group.position.set(x, 0, z);
    this.body.rotation.y = facing;
    this.pose(this.phase, this.amp);
    this.body.rotation.y = facing; // pose đặt lại rotation khi nghỉ
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const k of this.parts.held) this.cache.release(k);
    this.parts.held.length = 0;
    this.group.removeFromParent();
    this.group.clear();
  }
}
