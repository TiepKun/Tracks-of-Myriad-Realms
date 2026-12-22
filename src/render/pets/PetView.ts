import { Group, MeshBasicMaterial } from 'three';
import type { Material, Mesh } from 'three';
import { AssetCache } from '../AssetCache';
import { PetParts } from './PetModel';
import type { PetPose } from './PetModel';
import { builderFor } from './species';
import type { EnemyVariant } from '../../core/data/types';
import { MotionRig } from '../motion';
import { GaitClock, PET_GAIT_MS } from '../gait-defs';
import type { PetGait } from '../gait-defs';
import { isStill } from '../still';
import type { OneShotAction } from '../motion-defs';

/** Tốc độ vào/ra nhịp bước (1/s). Dừng hẳn (amp = 0) khi đã đủ nhỏ để hai khung đứng yên giống hệt nhau. */
const WALK_REF_SPEED = 5; // m/s, tốc độ đi mà nhịp 600 ms hợp
const AMP_K = 14;
const AMP_EPS = 0.02;

/** T-129. Khung Bị đánh nháy trắng trong khung đầu của sheet T-104 B (60 ms). */
export const FLASH_MS = 60;
/** Vật liệu nháy trắng dùng chung, chỉ gán tạm lên mesh của đúng thực thể đang bị đánh (không tách mesh, không thêm lượt vẽ). */
const FLASH_MAT = new MeshBasicMaterial({ color: 0xfffaee });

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
  private readonly clock = new GaitClock<PetGait>(PET_GAIT_MS);
  private idle = false;
  private amp = 0;
  private lastGait: { g: PetGait; f: number } | null = null;
  private disposed = false;
  private flashDone = false;
  private readonly flashed = new Map<Mesh, Material | Material[]>();

  constructor(
    private readonly cache: AssetCache,
    readonly speciesId: string,
    readonly variant: EnemyVariant = 'thuong',
  ) {
    this.group.name = `pet:${speciesId}`;
    this.body.rotation.order = 'YXZ'; // quay hướng trước rồi lắc nghiêng
    this.bob.add(this.body);
    this.act.add(this.bob);
    this.group.add(this.act);
    this.motion = new MotionRig(this.act, speciesId);
    this.parts = new PetParts(cache, this.body, this.bob);
    this.pose = builderFor(speciesId, variant)(this.parts, this.bob);
    this.group.traverse((o) => {
      const m = o as { isMesh?: boolean; castShadow: boolean; material?: { transparent?: boolean } };
      if (m.isMesh) m.castShadow = !m.material?.transparent && !(o as Mesh).userData['rim']; // viền sáng không đổ bóng
    });
    this.pose(null);
    this.motion.setUnits(this.pose.units);
  }

  /** T-138. Số mảnh Giáp Gai còn lại (null = không có giáp): mô hình có mảng giáp thì ẩn mảng đã mất, hiện lõi khi 0 mảnh. */
  setArmor(n: number | null): void {
    this.pose.armor?.(n);
  }

  /** Nhún nhẹ khi đứng yên theo khung "Đứng yên" (bỏ qua khi cờ still). Mặc định tắt để đứng yên là tư thế nghỉ cố định. */
  set idleBob(v: boolean) {
    this.idle = v;
  }

  /** Dáng và khung nhịp hiện tại (null = tư thế nghỉ cố định). Dùng cho đầu dò e2e. */
  get gait(): { g: PetGait; f: number } | null {
    return this.lastGait;
  }

  /** Ghim khung nhịp (chỉ e2e). */
  pinFrame(f: number | null): void {
    this.clock.pin = f;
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

  /** Đã ở khung cuối của Gục (T-131: đầu dò e2e kiểm đơn vị gục đã diễn hết khung). */
  get downSettled(): boolean {
    return this.motion.current === 'guc' && !this.motion.running;
  }

  /** Còn một động tác một lần đang chạy dở (Đánh/Bị đánh/Gục chưa tới khung cuối). */
  get acting(): boolean {
    return this.motion.running;
  }

  /** Đang nháy trắng (khung Bị đánh). */
  get flashing(): boolean {
    return this.flashed.size > 0;
  }

  /** Bật/tắt nháy: thay vật liệu của mesh đặc bằng vật liệu trắng dùng chung và trả lại khi tắt. Vật liệu trong suốt (quầng) giữ nguyên. */
  private setFlash(on: boolean): void {
    if (on === this.flashing) return;
    if (!on) {
      for (const [m, mat] of this.flashed) m.material = mat;
      this.flashed.clear();
      return;
    }
    this.group.traverse((o) => {
      const m = o as Mesh;
      const mat = m.material as Material | undefined;
      if (!m.isMesh || !mat || Array.isArray(mat) || mat.transparent || m.userData['rim']) return; // viền sáng không bị nháy trắng
      this.flashed.set(m, mat);
      m.material = FLASH_MAT;
    });
  }

  /** Chạy khung chuyển động và đi bộ ở vị trí/hướng hiện có (dùng trong sân trận). */
  tick(dt: number): void {
    this.step(dt, false, 1);
  }

  /** `speed` (m/s, T-152): tốc độ thật của pet; nhịp đi 600 ms hợp tốc độ đi 5 m/s, nhanh hơn thì nhịp nhanh theo để chân không trượt. */
  update(x: number, z: number, facing: number, dt: number, moving: boolean, speed = WALK_REF_SPEED): void {
    this.group.position.set(x, 0, z);
    this.facing = facing;
    this.step(dt, moving, Math.max(1, speed / WALK_REF_SPEED));
  }

  private step(dt: number, moving: boolean, rate: number): void {
    this.amp = stepAmp(this.amp, moving, dt);
    const acting = this.motion.current !== null; // đang có động tác một lần: không chạy nhịp idle chồng lên
    const g: PetGait | null = this.amp > 0 ? 'di' : this.idle && !isStill() && !acting ? 'idle' : null;
    const sample = this.clock.tick(dt * 1000 * (g === 'di' ? rate : 1), g);
    this.lastGait = sample && { g: sample.gait, f: sample.frame };
    this.motion.tick(dt * 1000);
    const hit = this.motion.current === 'bi-danh';
    if (!hit) this.flashDone = false;
    const flash = hit && (this.motion.elapsedMs < FLASH_MS || !this.flashDone);
    if (flash) this.flashDone = true;
    this.setFlash(flash);
    this.motion.begin();
    this.body.rotation.y = this.facing;
    this.pose(sample && { gait: sample.gait, frame: sample.frame, amp: sample.gait === 'idle' ? 1 : this.amp });
    this.body.rotation.y = this.facing; // pose đặt lại rotation khi nghỉ
    this.motion.apply(this.facing, dt * 1000, moving);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.setFlash(false);
    this.parts.releaseAll();
    this.group.removeFromParent();
    this.group.clear();
  }
}
