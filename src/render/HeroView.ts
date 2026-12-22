import { Group } from 'three';
import { AssetCache } from './AssetCache';
import { PetParts } from './pets/PetModel';
import type { PetPose } from './pets/PetModel';
import { stepAmp } from './pets/PetView';
import { GaitClock, HERO_GAIT_MS } from './gait-defs';
import type { HeroGait } from './gait-defs';
import { isStill } from './still';
import { MotionRig } from './motion';
import type { OneShotAction } from './motion-defs';
import { buildHero } from './hero-models';
import type { HeroBodyId } from './hero-models';
import { DEFAULT_OUTFIT } from '../core/data/outfits';
import type { OutfitId } from '../core/data/outfits';

// T-118. Nhà Chinh Phục trong cảnh: hai mô hình riêng nam/nữ (T-075 C) từ `hero-models`. Chỉ hiển thị, không giữ luật.
// Hướng: rotation.y = atan2(dx, dz), mặt ở +z cục bộ. Cấu trúc: group (vị trí) > act (khung chuyển động T-124) > bob > body (xoay theo hướng).
// Đứng yên = tư thế nghỉ cố định (không nhún) để giữ khóa pixel; `idleBob` bật nhún nhẹ theo khung "Đứng yên" (cờ still tắt nó).
export class HeroView {
  readonly group = new Group();
  private readonly bob = new Group();
  private readonly body = new Group();
  private readonly act = new Group();
  private motion: MotionRig | null = null;
  private idle = false;
  private parts: PetParts | null = null;
  private pose: PetPose = () => {};
  private current: HeroBodyId | null = null;
  private currentOutfit: OutfitId = DEFAULT_OUTFIT;
  private facing = 0;
  private readonly clock = new GaitClock<HeroGait>(HERO_GAIT_MS);
  private run = false;
  private amp = 0;
  private lastGait: { g: HeroGait; f: number } | null = null;
  private disposed = false;

  constructor(
    private readonly cache: AssetCache,
    body: HeroBodyId = 'nam',
    outfit: OutfitId = DEFAULT_OUTFIT,
  ) {
    this.group.name = 'hero';
    this.body.rotation.order = 'YXZ';
    this.bob.add(this.body);
    this.act.add(this.bob);
    this.group.add(this.act);
    this.setBody(body, outfit);
  }

  get bodyId(): HeroBodyId {
    return this.current ?? 'nam';
  }

  get outfitId(): OutfitId {
    return this.currentOutfit;
  }

  /** Đổi sang mô hình khác (khi chọn, đổi trang phục hoặc nạp bản lưu). Cùng thân và cùng bộ thì không làm gì. */
  setBody(body: HeroBodyId, outfit: OutfitId = DEFAULT_OUTFIT): void {
    if (this.disposed || (this.current === body && this.currentOutfit === outfit)) return;
    this.release();
    this.current = body;
    this.currentOutfit = outfit;
    this.parts = new PetParts(this.cache, this.body, this.bob);
    this.pose = buildHero(body, this.parts, outfit);
    this.group.traverse((o) => {
      const m = o as { isMesh?: boolean; castShadow: boolean };
      if (m.isMesh) m.castShadow = true;
    });
    this.amp = 0;
    this.pose(null);
    this.body.rotation.y = this.facing;
    this.motion = new MotionRig(this.act, body);
    this.motion.setUnits(this.pose.units);
  }

  set idleBob(v: boolean) {
    this.idle = v;
  }

  /** Dáng và khung nhịp hiện tại (null = tư thế nghỉ cố định). Dùng cho đầu dò e2e. */
  get gait(): { g: HeroGait; f: number } | null {
    return this.lastGait;
  }

  /** Ghim khung nhịp (chỉ e2e). */
  pinFrame(f: number | null): void {
    this.clock.pin = f;
  }

  /** Động tác một lần theo khung T-104 B: Đánh, Bị đánh, Gục (giữ khung cuối). */
  play(a: OneShotAction): void {
    this.motion?.play(a);
  }

  clearMotion(): void {
    this.motion?.clear();
  }

  get action(): OneShotAction | null {
    return this.motion?.current ?? null;
  }

  private release(): void {
    this.parts?.releaseAll();
    this.body.clear();
    this.bob.clear();
    this.bob.add(this.body);
    this.parts = null;
    this.motion = null;
  }

  /** `y`: độ cao mặt đứng (trên gờ đá, T-128); mặc định mặt đất. */
  setPosition(x: number, z: number, y = 0): void {
    this.group.position.set(x, y, z);
  }

  setFacing(rad: number): void {
    this.facing = rad;
    this.body.rotation.y = rad;
  }

  /** Nhịp theo thời gian thật (T-152): đi 16 khung, chạy 14 khung, đứng yên 12 khung. `moving` false → về tư thế nghỉ rồi đứng yên hẳn. */
  update(dt: number, moving: boolean, running = false): void {
    this.amp = stepAmp(this.amp, moving, dt);
    if (moving) this.run = running;
    const g: HeroGait | null = this.amp > 0 ? (this.run ? 'chay' : 'di') : this.idle && !isStill() && !this.motion?.current ? 'idle' : null;
    const sample = this.clock.tick(dt * 1000, g);
    this.lastGait = sample && { g: sample.gait, f: sample.frame };
    this.motion?.tick(dt * 1000);
    this.motion?.begin();
    this.pose(sample && { gait: sample.gait, frame: sample.frame, amp: sample.gait === 'idle' ? 1 : this.amp });
    this.body.rotation.y = this.facing;
    this.motion?.apply(this.facing, dt * 1000, moving);
  }

  /** Điểm ngực (thế giới) làm đích tia che khuất. */
  chestPoint(out: { x: number; y: number; z: number }): void {
    out.x = this.group.position.x;
    out.y = this.group.position.y + 1.0;
    out.z = this.group.position.z;
  }

  dispose(): void {
    if (this.disposed) return;
    this.release();
    this.disposed = true;
    this.group.removeFromParent();
    this.group.clear();
  }
}
