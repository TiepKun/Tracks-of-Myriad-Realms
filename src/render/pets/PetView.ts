import { Group } from 'three';
import { AssetCache } from '../AssetCache';
import { PetParts } from './PetModel';
import type { PetPose } from './PetModel';
import { builderFor } from './species';
import { MotionRig } from '../motion';
import { GAIT_RATE } from '../motion-defs';
import type { OneShotAction } from '../motion-defs';

/** Nhịp bước: rad/s khi đi, một vòng = 480 ms theo bốn khung "Đi" của T-104 B. Chạy theo thời gian thật nên không phụ thuộc FPS. */
export { GAIT_RATE };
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
 * group (vị trí) > act (khung chuyển động T-124) > bob (không xoay) > body (xoay theo hướng).
 * Đứng yên = tư thế nghỉ cố định, không nhún (trừ khi bật `idleBob`; cờ still luôn tắt nó).
 */
export class PetView {
  readonly group = new Group();
  private readonly bob = new Group();
  private readonly body = new Group();
  private readonly act = new Group();
  private readonly motion: MotionRig;
  private facing = 0;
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
    this.act.add(this.bob);
    this.group.add(this.act);
    this.motion = new MotionRig(this.act, speciesId);
    this.parts = new PetParts(cache, this.body, this.bob);
    this.pose = builderFor(speciesId)(this.parts, this.bob);
    this.group.traverse((o) => {
      const m = o as { isMesh?: boolean; castShadow: boolean; material?: { transparent?: boolean } };
      if (m.isMesh) m.castShadow = !m.material?.transparent;
    });
    this.pose(0, 0);
    this.motion.setUnits(this.pose.units);
  }

  /** Nhún nhẹ khi đứng yên theo khung "Đứng yên" (bỏ qua khi cờ still). Mặc định tắt để đứng yên là tư thế nghỉ cố định. */
  set idleBob(v: boolean) {
    this.motion.idleBob = v;
  }

  /** Phát một động tác một lần theo khung T-104 B: Đánh, Bị đánh hoặc Gục (Gục giữ khung cuối). */
  play(a: OneShotAction): void {
    this.motion.play(a);
  }

  /** Vào cảnh đã gục sẵn: đặt thẳng khung cuối của Gục. */
  settleDown(): void {
    this.motion.settle('guc');
  }

  /** Bỏ động tác đang giữ (hồi sinh). */
  clearMotion(): void {
    this.motion.clear();
  }

  get action(): OneShotAction | null {
    return this.motion.current;
  }

  /** Chạy khung chuyển động và đi bộ ở vị trí/hướng hiện có (dùng trong sân trận). */
  tick(dt: number): void {
    this.step(dt, false);
  }

  update(x: number, z: number, facing: number, dt: number, moving: boolean): void {
    this.group.position.set(x, 0, z);
    this.facing = facing;
    this.step(dt, moving);
  }

  private step(dt: number, moving: boolean): void {
    this.amp = stepAmp(this.amp, moving, dt);
    if (this.amp > 0) this.phase += dt * GAIT_RATE;
    this.motion.tick(dt * 1000);
    this.motion.begin();
    this.body.rotation.y = this.facing;
    this.pose(this.phase, this.amp);
    this.body.rotation.y = this.facing; // pose đặt lại rotation khi nghỉ
    this.motion.apply(this.facing, dt * 1000, moving);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.parts.releaseAll();
    this.group.removeFromParent();
    this.group.clear();
  }
}
