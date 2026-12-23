import { BoxGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import type { BufferGeometry, Material } from 'three';
import type { BattleEvent, Slot } from '../core/combat/types';
import { INTENTS } from '../core/data/intents';
import type { EnemyVariant } from '../core/data/types';
import type { StageView } from '../game/stage-view';
import { AssetCache } from './AssetCache';
import { P } from './palette';
import { PetView } from './pets/PetView';
import { BOSS_BACK, BOSS_SCALE, stageLayout } from './stage-layout';
import { HANG_EVENT_VFX, attackVfxId, enemyHitVfxId } from './vfx-defs';
import { motionHitMs, motionTotalMs } from './motion-defs';
import type { OneShotAction } from './motion-defs';
import type { PlayOpts, VfxLayer } from './Vfx';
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
/** Khung o-gai-dat (0 chấm, 1-3 thoi dưới đất, 4+ tinh thể mọc cao dần) dừng lại khi Ô Gai còn hiệu lực: thấp sát nền, pet nhìn rõ. */
export const GAI_HOLD_FRAME = 4;
/** Bước mô phỏng khi tua (giây) và số bước tối đa (chống vòng lặp vô hạn). */
const FF_STEP = 0.05;
const FF_MAX_STEPS = 400;
/** Ốc gục thì thụt vào vỏ và chỉ nghiêng nhẹ thay vì lật ngang (T-104 B, chỉnh theo lưu ý artist). */
const DOWN_TILT: Readonly<Record<string, number>> = { 'oc-bac-thang': 0.3, 'me-re-nguoc': 0.6 };
const SLOTS: readonly Slot[] = [0, 1, 2];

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
  /** Tỉ lệ mô hình (boss to hơn pet). */
  scale: number;
}

interface Foe { species: string; variant: EnemyVariant; ent: Entity }

interface Beat {
  at: number;
  dur: number;
  ent: () => Entity | null;
  kind: 'lunge' | 'shake' | 'act' | 'down' | 'call';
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
  /** T-138. Địch theo ô địch (trái, giữa, phải). */
  private readonly foes = new Map<Slot, Foe>();
  /** Khóa dải giữ (Ô Gai) mà sân này đã phát, để gỡ khi gỡ sân. */
  private readonly heldKeys = new Set<string>();
  private view: StageView | null = null;
  private clock = 0;
  private tl = 0;
  /** Giờ (dòng thời gian sân) mà hành động kế tiếp được phép bắt đầu: vòng mới xếp hàng sau đuôi vòng trước (T-131). */
  private queueEnd = 0;
  private beats: Beat[] = [];
  private disposed = false;
  private readonly ring: Group;
  private readonly pickRing: Group;
  private readonly marks: Group[];
  private readonly owned: Array<{ dispose(): void }> = [];

  constructor(cache: AssetCache, center: Vec2Like, yaw: number, private readonly vfx: VfxLayer | null = null) {
    this.cache = cache;
    this.layout = stageLayout(center, yaw);
    this.group.name = 'battle-stage';
    this.ring = this.buildRing();
    this.pickRing = this.buildRing();
    this.marks = [0, 1, 2].map(() => this.buildMark());
    this.group.add(this.ring, this.pickRing, ...this.marks);
  }

  /** Vị trí thế giới của ô ta (0..2) và của địch, để gắn hiệu ứng. */
  slotPos(slot: number): Vec2Like {
    return this.layout.slots[slot] ?? this.layout.center;
  }
  get enemyPos(): Vec2Like {
    return this.layout.enemy;
  }

  /** Vị trí gốc của ô địch; boss lùi ra sau để không đè hàng ta. */
  foePos(slot: Slot, variant: EnemyVariant | undefined = this.foes.get(slot)?.variant): Vec2Like {
    const base = this.layout.enemies[slot];
    if (variant !== 'boss') return base;
    const away = { x: this.layout.enemies[1].x - this.layout.slots[1].x, z: this.layout.enemies[1].z - this.layout.slots[1].z };
    const l = Math.hypot(away.x, away.z) || 1;
    return { x: base.x + (away.x / l) * BOSS_BACK, z: base.z + (away.z / l) * BOSS_BACK };
  }

  private foeEnt(slot: Slot): Entity | null {
    return this.foes.get(slot)?.ent ?? null;
  }

  private allEntities(): Entity[] {
    return [...this.pets.values(), ...[...this.foes.values()].map((f) => f.ent)];
  }

  private newEntity(species: string, x: number, z: number, facing: number, variant: EnemyVariant = 'thuong'): Entity {
    const view = new PetView(this.cache, species, variant);
    const wrap = new Group();
    wrap.add(view.group);
    this.group.add(wrap);
    view.update(0, 0, facing, 0, false);
    return { view, wrap, x, z, tx: x, tz: z, tilt: 0, downTilt: DOWN_TILT[species] ?? Math.PI / 2, down: false, want: false, holdDown: false, facing, phase: (this.pets.size + this.foes.size) * 1.7, ox: 0, oz: 0, scale: variant === 'boss' ? BOSS_SCALE : 1 };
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
    for (const slot of SLOTS) {
      const en = v.enemies[slot];
      let cur = this.foes.get(slot);
      if (cur && (!en || cur.species !== en.speciesId || cur.variant !== en.variant)) {
        this.dropEntity(cur.ent);
        this.foes.delete(slot);
        cur = undefined;
      }
      if (!en) continue;
      const p = this.foePos(slot, en.variant);
      const fresh = !cur;
      if (!cur) {
        cur = { species: en.speciesId, variant: en.variant, ent: this.newEntity(en.speciesId, p.x, p.z, L.enemyFacing, en.variant) };
        this.foes.set(slot, cur);
      }
      cur.ent.tx = p.x;
      cur.ent.tz = p.z;
      cur.ent.view.setArmor(en.armor);
      this.want(cur.ent, en.down, fresh && en.down);
    }

    const a = v.activeSlot !== null ? L.slots[v.activeSlot] : null;
    this.ring.visible = !!a && !v.slots[v.activeSlot!]?.down;
    if (a) this.ring.position.set(a.x, 0.07, a.z);
    const pk = v.pickSlot;
    const pf = pk !== null ? this.foes.get(pk) : undefined;
    this.pickRing.visible = pk !== null && !!pf && !pf.ent.down;
    if (pk !== null && pf) {
      const pp = this.foePos(pk);
      this.pickRing.position.set(pp.x, 0.07, pp.z);
      this.pickRing.scale.set(pf.ent.scale, 1, pf.ent.scale);
    }
    this.marks.forEach((m, i) => {
      const t = v.targetSlots.includes(i as Slot) ? L.slots[i] : null;
      m.visible = !!t;
      if (t) m.position.set(t.x, 0.075, t.z);
    });
    this.apply(0);
  }

  /**
   * Đặt lịch chuyển động cho các sự kiện một vòng (lao tới, rung khi trúng). Trạng thái hiển thị đã áp bằng `setView`.
   * T-155: `onShow` nhận chỉ số các sự kiện vừa diễn trên sân (đòn chạm, gai mọc, giáp vỡ, gục) đúng lúc đó, để HUD đổi theo
   * nhịp sân. Mỗi chỉ số báo đúng một lần, theo thứ tự thời gian; tua nhanh báo nốt phần còn lại.
   */
  play(events: readonly BattleEvent[], onShow?: (indices: number[]) => void): void {
    if (this.disposed) return;
    const L = this.layout;
    let beat = 0;
    // T-131. Người chơi chốt vòng mới ngay khi giao diện đổi vòng, lúc sân còn đang diễn vòng trước. Xếp vòng mới sau đuôi
    // vòng trước: nếu chạy chồng, đòn dở của vòng trước chạm vào bên đã chịu cú đánh cuối và đẩy nháy trắng sát lúc gục.
    const base = Math.max(this.tl, this.queueEnd);
    const petAt = (uid: string): Entity | null => this.pets.get(uid) ?? null;
    const foeAt = (slot: Slot) => (): Entity | null => this.foeEnt(slot);
    // Giờ cú đánh cuối trúng từng bên (khóa uid, hoặc `foe<ô>`) để hạ gục đặt ngay sau khung Bị đánh.
    const lastHit = new Map<string, number>();
    /** T-155. Giờ (dòng thời gian sân) HUD được hiện sự kiện `i`; sự kiện không có beat riêng theo sự kiện trước nó. */
    const showAt: Array<number | undefined> = [];
    const hitAt = (key: string, at: number, ent: () => Entity | null): void => {
      lastHit.set(key, at);
      this.hit(at, ent);
    };
    /** Đặt gục sau khung Bị đánh của cú trúng cuối; trả giờ gục (cả khi thực thể đã gục hoặc không có, để HUD vẫn có mốc). */
    const downAfterHit = (key: string, ent: Entity | null, fallbackAt: number): number => {
      const h = lastHit.get(key);
      const when = h === undefined ? fallbackAt : h + HURT_SEC;
      if (!ent || ent.down) return when;
      ent.holdDown = true;
      this.beats.push({ at: when, dur: 0.001, ent: () => ent, kind: 'down', dx: 0, dz: 0, amp: 0, fired: false });
      return when;
    };
    const dir = (from: Vec2Like, to: Vec2Like): { dx: number; dz: number } => {
      const l = Math.hypot(to.x - from.x, to.z - from.z) || 1;
      return { dx: (to.x - from.x) / l, dz: (to.z - from.z) / l };
    };
    const oursPos = (slot: Slot): Vec2Like => L.slots[slot]!;
    const foeCenter = (slot: Slot): Vec2Like => this.foePos(slot);
    const lunge = (at: number, ent: () => Entity | null, d: { dx: number; dz: number }, amp: number): void => {
      this.beats.push({ at, dur: LUNGE_SEC, ent, kind: 'lunge', ...d, amp, fired: false });
    };
    const call = (at: number, fn: () => void): void => {
      this.beats.push({ at, dur: 0.001, ent: () => null, kind: 'call', dx: 0, dz: 0, amp: 0, fired: false, onStart: fn });
    };
    const scaleOf = (slot: Slot): number => this.foes.get(slot)?.ent.scale ?? 1;
    /**
     * Chỉ số sự kiện kế tiếp cùng một đòn (cùng ô địch, cùng ý định), bỏ qua các sự kiện luật chèn giữa các ô trúng
     * (pet-guc, phan-don của ô địch này, hieu-ung của ý định này). Không có thì -1.
     */
    const nextVolley = (i: number, slot: Slot, intentId: string): number => {
      for (let j = i + 1; j < events.length; j++) {
        const n = events[j]!;
        if ((n.kind === 'dich-danh' || n.kind === 'truot') && n.enemySlot === slot && n.intentId === intentId) return j;
        const between = n.kind === 'pet-guc' || (n.kind === 'phan-don' && n.enemySlot === slot) || (n.kind === 'doi-giai-doan' && n.enemySlot === slot) || (n.kind === 'hieu-ung' && n.enemySlot === slot && n.intentId === intentId);
        if (!between) return -1;
      }
      return -1;
    };
    // VFX và rung cho giáp vỡ/đổi giai đoạn, gắn vào cú trúng gần nhất của ô địch (cùng khung chạm).
    const armorFx = (e: Extract<BattleEvent, { kind: 'mat-giap' | 'vo-giap' | 'doi-giai-doan' }>, at: number): number => {
      const slot = e.enemySlot;
      const when = (lastHit.get(`foe${slot}`) ?? at) + 0.04;
      this.fx(HANG_EVENT_VFX[e.kind] ?? null, foeCenter(slot), when - this.tl, { lift: (e.kind === 'doi-giai-doan' ? 0.9 : 0.5) * scaleOf(slot) });
      if (e.kind !== 'mat-giap') this.beats.push({ at: when, dur: SHAKE_SEC, ent: foeAt(slot), kind: 'shake', dx: 1, dz: 0, amp: e.kind === 'vo-giap' ? 0.3 : 0.22, fired: false });
      return when;
    };
    for (let i = 0; i < events.length; i++) {
      const e = events[i]!;
      const at = base + beat * BEAT_SEC;
      if (e.kind === 'pet-danh') {
        const to = foeCenter(e.enemySlot);
        lunge(at, () => petAt(e.uid), dir(oursPos(e.slot), to), 0.9);
        this.act(at, () => petAt(e.uid), 'danh');
        if (this.foes.has(e.enemySlot)) {
          hitAt(`foe${e.enemySlot}`, at + HIT_SEC, foeAt(e.enemySlot));
          this.fx(attackVfxId(this.pets.get(e.uid)?.view.speciesId ?? '', e.via), to, at - this.tl + HIT_SEC);
        }
        showAt[i] = at + HIT_SEC;
        beat++;
      } else if (e.kind === 'pet-phong-thu') {
        // Kỹ năng phòng thủ (Tán Che): dải kỹ năng ngay tại ô của pet.
        if (e.via === 'ky-nang') this.fx(attackVfxId(this.pets.get(e.uid)?.view.speciesId ?? '', 'ky-nang'), oursPos(e.slot), at - this.tl);
        showAt[i] = at;
        beat++;
      } else if (e.kind === 'mat-giap' || e.kind === 'vo-giap' || e.kind === 'doi-giai-doan') {
        // Gắn vào cú đánh vừa trúng (cùng khung chạm); đổi giai đoạn chiếm thêm một nhịp.
        showAt[i] = armorFx(e, at);
        if (e.kind === 'doi-giai-doan') beat++;
      } else if (e.kind === 'dich-danh' || e.kind === 'truot') {
        // Đòn diện rộng: các sự kiện liên tiếp cùng ô địch và cùng ý định gộp thành một beat, mọi ô trúng cùng lúc.
        const def = INTENTS[e.intentId];
        const area = def?.area ?? 'don';
        const group: Array<typeof e> = [e];
        const groupIdx: number[] = [i];
        // pet-guc, phan-don xen giữa các ô trúng: vẫn xử lý, sau khi các ô đã trúng cùng lúc. `k`: chỉ số sự kiện (mốc HUD).
        const deferred: Array<{ d: BattleEvent; k: number }> = [];
        if (area !== 'don') {
          for (let j = nextVolley(i, e.enemySlot, e.intentId); j >= 0; j = nextVolley(i, e.enemySlot, e.intentId)) {
            for (let k = i + 1; k < j; k++) deferred.push({ d: events[k]!, k });
            group.push(events[j] as typeof e);
            groupIdx.push(j);
            i = j;
          }
        }
        const centre = group.reduce((a, g) => ({ x: a.x + oursPos(g.slot).x / group.length, z: a.z + oursPos(g.slot).z / group.length }), { x: 0, z: 0 });
        if (this.foes.has(e.enemySlot)) {
          lunge(at, foeAt(e.enemySlot), dir(foeCenter(e.enemySlot), centre), 1.5);
          this.act(at, foeAt(e.enemySlot), 'danh');
        }
        for (const g of group) {
          if (g.kind === 'dich-danh') hitAt(g.uid, at + HIT_SEC, () => petAt(g.uid));
          // Mọi ô trúng của một ý định dùng cùng một dải (luật trừ cùng một tỉ lệ cho các ô).
          this.fx(enemyHitVfxId(e.intentId, area), oursPos(g.slot), at - this.tl + HIT_SEC);
        }
        for (const k of groupIdx) showAt[k] = at + HIT_SEC;
        for (const { d, k } of deferred) {
          showAt[k] = at + HIT_SEC; // phản đòn, hiệu ứng: cùng khung chạm của đòn gộp
          if (d.kind === 'phan-don' && this.foes.has(d.enemySlot)) hitAt(`foe${d.enemySlot}`, at + HIT_SEC, foeAt(d.enemySlot));
          else if (d.kind === 'pet-guc') showAt[k] = downAfterHit(d.uid, petAt(d.uid), at);
        }
        beat++;
        // Phản đòn kéo boss qua ngưỡng giữa đòn diện rộng: đổi giai đoạn diễn sau nhịp gộp, chiếm thêm một nhịp.
        for (const { d, k } of deferred) {
          if (d.kind === 'doi-giai-doan') {
            showAt[k] = armorFx(d, base + (beat - 1) * BEAT_SEC);
            beat++;
          }
        }
      } else if (e.kind === 'o-gai-dat') {
        // Gộp các ô gai cùng ô địch thành một beat: địch ra đòn, gai mọc rồi giữ ở khung thấp sát nền (GAI_HOLD_FRAME) tới khi hết hạn, để pet đứng trên ô không bị che.
        const group: Array<typeof e> = [e];
        showAt[i] = at + HIT_SEC;
        while (events[i + 1]?.kind === 'o-gai-dat' && (events[i + 1] as typeof e).enemySlot === e.enemySlot) {
          group.push(events[++i] as typeof e);
          showAt[i] = at + HIT_SEC; // gai mọc đúng khung chạm của đòn đặt gai
        }
        if (this.foes.has(e.enemySlot)) this.act(at, foeAt(e.enemySlot), 'danh');
        for (const g of group) {
          const key = `gai:${g.slot}`;
          const idDat = HANG_EVENT_VFX['o-gai-dat'] ?? '';
          call(at + HIT_SEC, () => {
            this.vfx?.stopHeld(key);
            this.heldKeys.add(key);
            this.vfx?.play(idDat, oursPos(g.slot), 0, { hold: key, holdFrame: GAI_HOLD_FRAME });
          });
        }
        beat++;
      } else if (e.kind === 'o-gai-dam') {
        hitAt(e.uid, at + HIT_SEC * 0.5, () => petAt(e.uid));
        this.fx(HANG_EVENT_VFX['o-gai-dam'] ?? null, oursPos(e.slot), at - this.tl);
        showAt[i] = at + HIT_SEC * 0.5;
        beat++;
      } else if (e.kind === 'o-gai-het') {
        const key = `gai:${e.slot}`;
        showAt[i] = at;
        call(at, () => {
          this.vfx?.stopHeld(key);
          this.heldKeys.delete(key);
          this.vfx?.play(HANG_EVENT_VFX['o-gai-het'] ?? '', oursPos(e.slot), 0);
        });
        beat++;
      } else if (e.kind === 'phan-don') {
        if (this.foes.has(e.enemySlot)) hitAt(`foe${e.enemySlot}`, at, foeAt(e.enemySlot));
        showAt[i] = at;
        beat++;
      } else if (e.kind === 'pet-guc') {
        showAt[i] = downAfterHit(e.uid, petAt(e.uid), at);
      } else if (e.kind === 'dich-guc') {
        showAt[i] = downAfterHit(`foe${e.enemySlot}`, this.foeEnt(e.enemySlot), at);
      }
    }
    if (beat > 0) this.queueEnd = base + beat * BEAT_SEC;
    if (onShow) this.scheduleShow(events.length, showAt, base, onShow);
  }

  /**
   * T-155. Xếp mốc HUD: sự kiện có beat theo giờ của nó; sự kiện không có beat riêng (đổi chỗ, chuẩn bị, choáng, thắng...)
   * theo giờ muộn nhất của các sự kiện trước nó (đầu vòng thì `base`). Gom theo giờ, xếp tăng dần để trong một bước cập nhật
   * các mốc vẫn báo theo thứ tự thời gian.
   */
  private scheduleShow(n: number, showAt: ReadonlyArray<number | undefined>, base: number, onShow: (indices: number[]) => void): void {
    const byTime = new Map<number, number[]>();
    let latest = base;
    for (let i = 0; i < n; i++) {
      const t = showAt[i] ?? latest;
      latest = Math.max(latest, t);
      const list = byTime.get(t);
      if (list) list.push(i);
      else byTime.set(t, [i]);
    }
    for (const t of [...byTime.keys()].sort((a, b) => a - b)) {
      const idx = byTime.get(t)!;
      this.beats.push({ at: t, dur: 0.001, ent: () => null, kind: 'call', dx: 0, dz: 0, amp: 0, fired: false, onStart: () => onShow(idx) });
    }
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

  private fx(id: string | null, at: Vec2Like, delaySec: number, opts?: PlayOpts): void {
    if (id) this.vfx?.play(id, at, Math.max(0, delaySec), opts);
  }

  private apply(dt: number): void {
    const f = 1 - Math.exp(-MOVE_K * dt);
    const ft = 1 - Math.exp(-TILT_K * dt);
    for (const e of this.allEntities()) {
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
      e.wrap.scale.set(e.scale, e.scale * (1 + breath), e.scale);
    }
  }

  update(dt: number): void {
    if (this.disposed) return;
    if (!isStill()) this.clock += dt;
    this.tl += dt;
    for (const e of this.allEntities()) {
      e.ox = 0;
      e.oz = 0;
    }
    this.beats = this.beats.filter((b) => this.tl < b.at + b.dur || ((b.kind === 'act' || b.kind === 'down' || b.kind === 'call') && !b.fired));
    for (const b of this.beats) {
      if (this.tl < b.at) continue;
      if (b.kind === 'call') {
        if (!b.fired) b.onStart?.();
        b.fired = true;
        continue;
      }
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
  info(): {
    ours: number; down: number; downSettled: number; busy: boolean; enemy: boolean; enemyDown: boolean; flashing: number; ring: number | null; mark: number | null;
    enemies: number; enemiesDown: number; pick: number | null; marks: number[]; spikes: number[]; enemyScale: number;
  } {
    const v = this.view;
    const foes = [...this.foes.values()];
    const marks = this.marks.flatMap((m, i) => (m.visible ? [i] : []));
    return {
      ours: this.pets.size,
      down: [...this.pets.values()].filter((e) => e.down).length,
      busy: this.busy,
      downSettled: [...this.pets.values()].filter((e) => e.down && e.view.downSettled && Math.abs(e.tilt - e.downTilt) < 0.02).length,
      enemy: foes.length > 0,
      enemyDown: foes.length > 0 && foes.every((f) => f.ent.down),
      flashing: this.allEntities().filter((e) => e.view.flashing).length,
      ring: this.ring.visible ? (v?.activeSlot ?? null) : null,
      mark: marks[0] ?? null,
      enemies: foes.length,
      enemiesDown: foes.filter((f) => f.ent.down).length,
      pick: this.pickRing.visible ? (v?.pickSlot ?? null) : null,
      marks,
      spikes: [...this.heldKeys].filter((k) => k.startsWith('gai:')).map((k) => Number(k.slice(4))).sort(),
      enemyScale: foes.reduce((m, f) => Math.max(m, f.ent.scale), 1),
    };
  }

  /** Còn chuyển động theo lịch (để e2e/VFX/giao diện biết khi nào sân diễn xong): beat chưa hết, hàng đợi chưa tới đuôi, hoặc còn khung/nháy. */
  get busy(): boolean {
    if (this.beats.length > 0 || this.tl < this.queueEnd) return true;
    return this.allEntities().some((e) => e.view.acting || e.view.flashing);
  }

  /**
   * T-132. Tua nhanh phần còn lại của lịch diễn tới đuôi hàng đợi: chạy mọi beat/khung/nháy còn lại (mỗi beat đúng một lần,
   * cùng thứ tự), áp gục ở khung cuối, đặt pet về ô đích và kết thúc VFX. Không bỏ sự kiện, không đổi trạng thái luật.
   */
  fastForward(): void {
    if (this.disposed) return;
    for (let i = 0; i < FF_MAX_STEPS && this.busy; i++) this.update(FF_STEP);
    for (const e of this.allEntities()) {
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
    for (const f of this.foes.values()) this.dropEntity(f.ent);
    this.foes.clear();
    for (const k of this.heldKeys) this.vfx?.stopHeld(k);
    this.heldKeys.clear();
    for (const o of this.owned) o.dispose();
    this.owned.length = 0;
    this.beats = [];
    this.group.removeFromParent();
    this.group.clear();
  }
}
