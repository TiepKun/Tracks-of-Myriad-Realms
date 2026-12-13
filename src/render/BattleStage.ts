import { BoxGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import type { BufferGeometry, Material } from 'three';
import type { BattleEvent } from '../core/combat/types';
import type { StageView } from '../game/stage-view';
import { AssetCache } from './AssetCache';
import { P } from './palette';
import { PetView } from './pets/PetView';
import { stageLayout } from './stage-layout';
import { attackVfxId } from './vfx-defs';
import { motionHitMs, motionTotalMs } from './motion-defs';
import type { OneShotAction } from './motion-defs';
import type { VfxLayer } from './Vfx';
import type { StageLayout } from './stage-layout';
import { isStill } from './still';
import type { Vec2Like } from './CameraRig';

// T-114. Sân trận 3D: pet ta ở ô trái/giữa/phải, địch đối diện, vòng sáng ô đang chọn, dấu đỏ ô bị nhắm.
// Chỉ phản ánh `StageView` (dựng từ trạng thái trận) và sự kiện vòng; không giữ luật, không đổi trạng thái.
// Mọi chuyển động chạy theo thời gian thật nên không phụ thuộc FPS.

const MOVE_K = 12; // 1/s, tốc độ pet đổi ô
const TILT_K = 14; // 1/s, tốc độ ngã xuống khi gục
const DOWN_Y = 0.3;
const HOP_PER_M = 0.3;
const BREATH_RATE = 2.2;
const BREATH_AMP = 0.025;
/** Giãn cách giữa hai hành động liên tiếp trong cùng một vòng (giây). */
export const BEAT_SEC = 0.6;
/** Khung chạm của Đánh (T-104 B): VFX và rung của bên bị đánh phát đúng lúc này, tính từ đầu động tác. */
export const HIT_SEC = motionHitMs('danh') / 1000;
/** Từ lúc chạm tới khi khung Bị đánh xong: pet hết HP bắt đầu gục sau đó (T-129). */
export const HURT_SEC = motionTotalMs('bi-danh') / 1000;
const LUNGE_SEC = HIT_SEC * 2; // lao tới đỉnh đúng lúc chạm
const SHAKE_SEC = 0.28;
/** Bước mô phỏng khi tua (giây) và số bước tối đa (chống vòng lặp vô hạn). */
const FF_STEP = 0.05;
const FF_MAX_STEPS = 400;
/** Ốc gục thì thụt vào vỏ và chỉ nghiêng nhẹ thay vì lật ngang (T-104 B, chỉnh theo lưu ý artist). */
const DOWN_TILT: Readonly<Record<string, number>> = { 'oc-bac-thang': 0.3 };

interface Entity {
  view: PetView;
  wrap: Group;
  x: number;
  z: number;
  tx: number;
  tz: number;
  tilt: number;
  /** Góc nghiêng khi gục (rad). */
  downTilt: number;
  down: boolean;
  /** Trạng thái gục theo bản chụp trận mới nhất; `down` đuổi theo sau cú đánh cuối (T-129). */
  want: boolean;
  /** Đang chờ sự kiện hạ gục phát tới: `setView` chưa áp trạng thái gục. */
  holdDown: boolean;
  facing: number;
  phase: number;
  /** Độ lệch tạm (lao tới, rung) cộng vào vị trí, tính ở khung hiện tại. */
  ox: number;
  oz: number;
}

interface Beat {
  at: number;
  dur: number;
  ent: () => Entity | null;
  kind: 'lunge' | 'shake' | 'act' | 'down';
  /** Với kind 'act': động tác khung T-104 B phát cho thực thể. */
  action?: OneShotAction;
  /** Hướng (đơn vị) và biên độ của độ lệch. */
  dx: number;
  dz: number;
  amp: number;
  fired: boolean;
  onStart?: () => void;
}

export class BattleStage {
  readonly group = new Group();
  readonly layout: StageLayout;
  private readonly cache: AssetCache;
  private readonly pets = new Map<string, Entity>();
  private enemy: { species: string; ent: Entity } | null = null;
  /** Ô địch của địch đang dựng (T-134); undefined = không lọc. */
  private enemySlot: number | undefined;
  private view: StageView | null = null;
  private clock = 0;
  private tl = 0;
  /** Giờ (dòng thời gian sân) mà hành động kế tiếp được phép bắt đầu: vòng mới xếp hàng sau đuôi vòng trước (T-131). */
  private queueEnd = 0;
  private beats: Beat[] = [];
  private disposed = false;
  private readonly ring: Group;
  private readonly mark: Group;
  private readonly owned: Array<{ dispose(): void }> = [];

  constructor(cache: AssetCache, center: Vec2Like, yaw: number, private readonly vfx: VfxLayer | null = null) {
    this.cache = cache;
    this.layout = stageLayout(center, yaw);
    this.group.name = 'battle-stage';
    this.ring = this.buildRing();
    this.mark = this.buildMark();
    this.group.add(this.ring, this.mark);
  }

  /** Vị trí thế giới của ô ta (0..2) và của địch, để gắn hiệu ứng. */
  slotPos(slot: number): Vec2Like {
    return this.layout.slots[slot] ?? this.layout.center;
  }
  get enemyPos(): Vec2Like {
    return this.layout.enemy;
  }

  private newEntity(species: string, x: number, z: number, facing: number): Entity {
    const view = new PetView(this.cache, species);
    const wrap = new Group();
    wrap.add(view.group);
    this.group.add(wrap);
    view.update(0, 0, facing, 0, false);
    return { view, wrap, x, z, tx: x, tz: z, tilt: 0, downTilt: DOWN_TILT[species] ?? Math.PI / 2, down: false, want: false, holdDown: false, facing, phase: this.pets.size * 1.7, ox: 0, oz: 0 };
  }

  /** Đổi trạng thái gục: ngã dần cùng khung Gục; thực thể vào sân đã gục sẵn thì đặt thẳng khung cuối. */
  private setDown(e: Entity, down: boolean, fresh: boolean): void {
    if (e.down === down && !fresh) return;
    e.down = down;
    if (down) {
      if (fresh) {
        e.view.settleDown();
        e.tilt = e.downTilt;
      } else e.view.play('guc');
    } else e.view.clearMotion();
  }

  /** Áp trạng thái gục của bản chụp; nếu cú đánh cuối còn trong lịch phát thì chờ tới sự kiện hạ gục. */
  private want(e: Entity, down: boolean, fresh: boolean): void {
    e.want = down;
    if (fresh || !e.holdDown || !down) {
      e.holdDown = false;
      this.setDown(e, down, fresh);
    }
  }

  private dropEntity(e: Entity): void {
    e.view.dispose();
    e.wrap.removeFromParent();
  }

  /** Áp bản chụp trận: tạo/gỡ pet, đặt đích từng ô, trạng thái gục, vòng sáng và dấu nhắm. */
  setView(v: StageView): void {
    if (this.disposed) return;
    this.view = v;
    const L = this.layout;
    const seen = new Set<string>();
    v.slots.forEach((s, i) => {
      if (!s) return;
      seen.add(s.uid);
      let e = this.pets.get(s.uid);
      if (e && e.view.speciesId !== s.speciesId) {
        this.dropEntity(e);
        e = undefined;
      }
      const p = L.slots[i]!;
      const fresh = !e;
      if (!e) {
        e = this.newEntity(s.speciesId, p.x, p.z, L.oursFacing);
        this.pets.set(s.uid, e);
      }
      e.tx = p.x;
      e.tz = p.z;
      this.want(e, s.down, fresh && s.down);
    });
    for (const [uid, e] of this.pets) {
      if (!seen.has(uid)) {
        this.dropEntity(e);
        this.pets.delete(uid);
      }
    }
    this.enemySlot = v.enemy.slot;
    if (this.enemy && this.enemy.species !== v.enemy.speciesId) {
      this.dropEntity(this.enemy.ent);
      this.enemy = null;
    }
    const freshEnemy = !this.enemy;
    if (!this.enemy) this.enemy = { species: v.enemy.speciesId, ent: this.newEntity(v.enemy.speciesId, L.enemy.x, L.enemy.z, L.enemyFacing) };
    this.want(this.enemy.ent, v.enemy.down, freshEnemy && v.enemy.down);

    const a = v.activeSlot !== null ? L.slots[v.activeSlot] : null;
    this.ring.visible = !!a && !v.slots[v.activeSlot!]?.down;
    if (a) this.ring.position.set(a.x, 0.07, a.z);
    const t = v.targetSlot !== null ? L.slots[v.targetSlot] : null;
    this.mark.visible = !!t;
    if (t) this.mark.position.set(t.x, 0.075, t.z);
    this.apply(0);
  }

  /** Đặt lịch chuyển động cho các sự kiện một vòng (lao tới, rung khi trúng). Trạng thái hiển thị đã áp bằng `setView`. */
  play(events: readonly BattleEvent[]): void {
    if (this.disposed) return;
    const L = this.layout;
    let beat = 0;
    // T-131. Người chơi chốt vòng mới ngay khi giao diện đổi vòng, lúc sân còn đang diễn vòng trước. Xếp vòng mới sau đuôi
    // vòng trước: nếu chạy chồng, đòn dở của vòng trước chạm vào bên đã chịu cú đánh cuối và đẩy nháy trắng sát lúc gục.
    const base = Math.max(this.tl, this.queueEnd);
    const petAt = (uid: string): Entity | null => this.pets.get(uid) ?? null;
    const enemyEnt = (): Entity | null => this.enemy?.ent ?? null;
    // Giờ cú đánh cuối trúng từng bên (khóa uid, hoặc 'enemy') để hạ gục đặt ngay sau khung Bị đánh.
    const lastHit = new Map<string, number>();
    const hitAt = (key: string, at: number, ent: () => Entity | null): void => {
      lastHit.set(key, at);
      this.hit(at, ent);
    };
    const downAfterHit = (key: string, ent: Entity | null, fallbackAt: number): void => {
      if (!ent || ent.down) return;
      ent.holdDown = true;
      const h = lastHit.get(key);
      this.beats.push({ at: h === undefined ? fallbackAt : h + HURT_SEC, dur: 0.001, ent: () => ent, kind: 'down', dx: 0, dz: 0, amp: 0, fired: false });
    };
    const dir = (from: Vec2Like, to: Vec2Like): { dx: number; dz: number } => {
      const l = Math.hypot(to.x - from.x, to.z - from.z) || 1;
      return { dx: (to.x - from.x) / l, dz: (to.z - from.z) / l };
    };
    // Ô đầu vòng: pet đổi chỗ trong vòng thì sự kiện vẫn dùng slot sau hoán đổi nên lấy vị trí từ sự kiện.
    // T-134. Sân chỉ dựng một địch (T-138 làm ba): sự kiện của địch ở ô khác không diễn lên thực thể này.
    const mine = (enemySlot: number): boolean => this.enemySlot === undefined || this.enemySlot === enemySlot;
    for (const e of events) {
      const at = base + beat * BEAT_SEC;
      if (e.kind === 'pet-danh') {
        const d = dir(L.slots[e.slot]!, L.enemy);
        this.beats.push({ at, dur: LUNGE_SEC, ent: () => petAt(e.uid), kind: 'lunge', ...d, amp: 0.9, fired: false });
        this.act(at, () => petAt(e.uid), 'danh');
        if (mine(e.enemySlot)) {
          hitAt('enemy', at + HIT_SEC, enemyEnt);
          this.fx(attackVfxId(this.pets.get(e.uid)?.view.speciesId ?? '', e.via), L.enemy, at - this.tl + HIT_SEC);
        }
        beat++;
      } else if (e.kind === 'pet-phong-thu') {
        // Kỹ năng phòng thủ (Tán Che): dải kỹ năng ngay tại ô của pet.
        if (e.via === 'ky-nang') this.fx(attackVfxId(this.pets.get(e.uid)?.view.speciesId ?? '', 'ky-nang'), L.slots[e.slot]!, at - this.tl);
        beat++;
      } else if (e.kind === 'dich-danh' && mine(e.enemySlot)) {
        const d = dir(L.enemy, L.slots[e.slot]!);
        this.beats.push({ at, dur: LUNGE_SEC, ent: enemyEnt, kind: 'lunge', ...d, amp: 1.5, fired: false });
        this.act(at, enemyEnt, 'danh');
        hitAt(e.uid, at + HIT_SEC, () => petAt(e.uid));
        beat++;
      } else if (e.kind === 'phan-don' && mine(e.enemySlot)) {
        hitAt('enemy', at, enemyEnt);
        beat++;
      } else if (e.kind === 'pet-guc') {
        downAfterHit(e.uid, petAt(e.uid), at);
      } else if (e.kind === 'dich-guc' && mine(e.enemySlot)) {
        downAfterHit('enemy', enemyEnt(), at);
      } else if (e.kind === 'truot' && mine(e.enemySlot)) {
        const d = dir(L.enemy, L.slots[e.slot]!);
        this.beats.push({ at, dur: LUNGE_SEC, ent: enemyEnt, kind: 'lunge', ...d, amp: 1.5, fired: false });
        this.act(at, enemyEnt, 'danh');
        beat++;
      }
    }
    if (beat > 0) this.queueEnd = base + beat * BEAT_SEC;
  }

  /** Phát một động tác khung T-104 B cho thực thể tại thời điểm `at` của dòng thời gian sân. */
  private act(at: number, ent: () => Entity | null, action: OneShotAction): void {
    this.beats.push({ at, dur: 0.001, ent, kind: 'act', action, dx: 0, dz: 0, amp: 0, fired: false });
  }

  /** Bên bị đánh: rung thân và khung Bị đánh đúng lúc khung chạm. Thực thể đã gục thì giữ nguyên khung Gục. */
  private hit(at: number, ent: () => Entity | null): void {
    this.beats.push({ at, dur: SHAKE_SEC, ent, kind: 'shake', dx: 1, dz: 0, amp: 0.14, fired: false });
    this.act(at, () => {
      const e = ent();
      return e && !e.down ? e : null;
    }, 'bi-danh');
  }

  private fx(id: string | null, at: Vec2Like, delaySec: number): void {
    if (id) this.vfx?.play(id, at, Math.max(0, delaySec));
  }

  private apply(dt: number): void {
    const f = 1 - Math.exp(-MOVE_K * dt);
    const ft = 1 - Math.exp(-TILT_K * dt);
    const ents: Entity[] = [...this.pets.values()];
    if (this.enemy) ents.push(this.enemy.ent);
    for (const e of ents) {
      const dist = Math.hypot(e.tx - e.x, e.tz - e.z);
      if (dist < 1e-3) {
        e.x = e.tx;
        e.z = e.tz;
      } else {
        e.x += (e.tx - e.x) * f;
        e.z += (e.tz - e.z) * f;
      }
      const target = e.down ? e.downTilt : 0;
      e.tilt = Math.abs(target - e.tilt) < 1e-3 ? target : e.tilt + (target - e.tilt) * ft;
      const hop = Math.min(0.6, Math.hypot(e.tx - e.x, e.tz - e.z) * HOP_PER_M);
      const breath = e.down || isStill() ? 0 : Math.sin(this.clock * BREATH_RATE + e.phase) * BREATH_AMP;
      e.wrap.position.set(e.x + e.ox, hop + (e.down ? DOWN_Y * (e.tilt / (Math.PI / 2)) : 0), e.z + e.oz);
      e.view.tick(dt);
      e.wrap.rotation.z = e.tilt;
      e.wrap.scale.set(1, 1 + breath, 1);
    }
  }

  update(dt: number): void {
    if (this.disposed) return;
    if (!isStill()) this.clock += dt;
    this.tl += dt;
    const ents: Entity[] = [...this.pets.values()];
    if (this.enemy) ents.push(this.enemy.ent);
    for (const e of ents) {
      e.ox = 0;
      e.oz = 0;
    }
    this.beats = this.beats.filter((b) => this.tl < b.at + b.dur || ((b.kind === 'act' || b.kind === 'down') && !b.fired));
    for (const b of this.beats) {
      if (this.tl < b.at) continue;
      const ent = b.ent();
      if (b.kind === 'act') {
        if (!b.fired && ent && b.action) ent.view.play(b.action);
        b.fired = true; // thực thể đã gỡ hoặc đã gục thì bỏ động tác
        continue;
      }
      if (b.kind === 'down') {
        if (!b.fired && ent) {
          ent.holdDown = false;
          this.setDown(ent, ent.want, false);
        }
        b.fired = true;
        continue;
      }
      if (!ent) continue;
      const t = (this.tl - b.at) / b.dur;
      if (b.kind === 'lunge') {
        const k = Math.sin(Math.PI * t) * b.amp;
        ent.ox += b.dx * k;
        ent.oz += b.dz * k;
      } else {
        const k = Math.sin(Math.PI * 4 * t) * (1 - t) * b.amp;
        ent.ox += b.dx * k;
        ent.oz += b.dz * k;
      }
    }
    this.apply(dt);
  }

  /** Ảnh chụp giá trị thường cho đầu dò e2e. */
  info(): { ours: number; down: number; downSettled: number; busy: boolean; enemy: boolean; enemyDown: boolean; flashing: number; ring: number | null; mark: number | null } {
    const v = this.view;
    return {
      ours: this.pets.size,
      down: [...this.pets.values()].filter((e) => e.down).length,
      busy: this.busy,
      downSettled: [...this.pets.values()].filter((e) => e.down && e.view.downSettled && Math.abs(e.tilt - e.downTilt) < 0.02).length,
      enemy: this.enemy !== null,
      enemyDown: this.enemy?.ent.down ?? false,
      flashing: [...this.pets.values(), ...(this.enemy ? [this.enemy.ent] : [])].filter((e) => e.view.flashing).length,
      ring: this.ring.visible ? (v?.activeSlot ?? null) : null,
      mark: this.mark.visible ? (v?.targetSlot ?? null) : null,
    };
  }

  /** Còn chuyển động theo lịch (để e2e/VFX/giao diện biết khi nào sân diễn xong): beat chưa hết, hàng đợi chưa tới đuôi, hoặc còn khung/nháy. */
  get busy(): boolean {
    if (this.beats.length > 0 || this.tl < this.queueEnd) return true;
    const ents: Entity[] = [...this.pets.values()];
    if (this.enemy) ents.push(this.enemy.ent);
    return ents.some((e) => e.view.acting || e.view.flashing);
  }

  /**
   * T-132. Tua nhanh phần còn lại của lịch diễn tới đuôi hàng đợi: chạy mọi beat/khung/nháy còn lại (mỗi beat đúng một lần,
   * cùng thứ tự), áp gục ở khung cuối, đặt pet về ô đích và kết thúc VFX. Không bỏ sự kiện, không đổi trạng thái luật.
   */
  fastForward(): void {
    if (this.disposed) return;
    for (let i = 0; i < FF_MAX_STEPS && this.busy; i++) this.update(FF_STEP);
    const ents: Entity[] = [...this.pets.values()];
    if (this.enemy) ents.push(this.enemy.ent);
    for (const e of ents) {
      e.x = e.tx;
      e.z = e.tz;
      if (e.down) e.tilt = e.downTilt;
    }
    this.queueEnd = Math.min(this.queueEnd, this.tl);
    this.vfx?.flush();
    this.apply(0);
  }

  private ownGeo<T extends BufferGeometry>(g: T): T {
    this.owned.push(g);
    return g;
  }
  private ownMat<T extends Material>(m: T): T {
    this.owned.push(m);
    return m;
  }
  private flat(color: number, opacity = 1): MeshBasicMaterial {
    return this.ownMat(new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  }
  private ringMesh(inner: number, outer: number, color: number, y: number, order: number): Mesh {
    const m = new Mesh(this.ownGeo(new RingGeometry(inner, outer, 28)), this.flat(color));
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.renderOrder = order;
    return m;
  }

  /** Vòng sáng vàng viền tối dưới chân ô đang chọn lệnh. */
  private buildRing(): Group {
    const g = new Group();
    g.add(this.ringMesh(0.62, 0.9, P.muc, 0, 3), this.ringMesh(0.68, 0.84, P.den, 0.005, 4));
    g.visible = false;
    return g;
  }

  /** Dấu đỏ ô bị ý định địch nhắm: vòng san hô viền tối và chữ X. */
  private buildMark(): Group {
    const g = new Group();
    g.add(this.ringMesh(0.88, 1.2, P.muc, 0, 3), this.ringMesh(0.94, 1.14, P.tanGiua, 0.005, 4));
    const bar = this.ownGeo(new BoxGeometry(1.5, 0.02, 0.22));
    const barBack = this.ownGeo(new BoxGeometry(1.62, 0.015, 0.34));
    for (const rot of [Math.PI / 4, -Math.PI / 4]) {
      const under = new Mesh(barBack, this.flat(P.muc));
      under.rotation.y = rot;
      under.position.y = 0.002;
      under.renderOrder = 3;
      const red = new Mesh(bar, this.flat(P.tanGiua));
      red.rotation.y = rot;
      red.position.y = 0.012;
      red.renderOrder = 4;
      g.add(under, red);
    }
    g.visible = false;
    return g;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const e of this.pets.values()) this.dropEntity(e);
    this.pets.clear();
    if (this.enemy) this.dropEntity(this.enemy.ent);
    this.enemy = null;
    for (const o of this.owned) o.dispose();
    this.owned.length = 0;
    this.beats = [];
    this.group.removeFromParent();
    this.group.clear();
  }
}
