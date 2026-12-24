import bgHang from '../../assets/duel-px/nen-hang.png';
import bgNgoai from '../../assets/duel-px/nen-ngoai.png';
import type { DuelEvent, DuelState } from '../../core/duel';
import type { EnemyVariant } from '../../core/data/types';
import type { DuelFrame, DuelScene, DuelStageView } from '../../game/duel-playback';
import { DUEL_WORLD as WORLD, duelView } from '../../game/pixel-view';
import type { PixelView } from '../../game/pixel-view';
import {
  beam, burst, charge, clamp, ease, gather, groundRing, hold, inkStar, mix, mixP, needle, ROOT, rs, slash, spark, speedLines, THORN, thorn,
} from './fx';
import type { P2 } from './fx';
import { label } from './label';
import { poseOf } from './poses';
import { cellAt, DARK, LIT, loadBitmap, Raster } from './raster';
import type { Hue } from './raster';
import { FOOT, loadRig } from './rig';
import type { Facing, PetRig } from './rig';

// T-163. Sân trận 1v1 bằng pixel 2.5D (hướng C, lưới 480x270): camera thấp sau lưng pet ta. Mọi khung hình chỉ phụ thuộc
// `DuelFrame`, nên tua hay dừng ở đâu cũng vẽ đúng. Sân chỉ đọc, không đổi trạng thái trận.

const BACKDROP: Readonly<Record<DuelScene, string>> = { ngoai: bgNgoai, hang: bgHang };

interface Spot { x: number; y: number; /** Tâm thân so với chân. */ cy: number; /** Nửa bề ngang bóng đất. */ shade: number }
const OWN: Readonly<Record<string, Spot>> = {
  'cu-la-ban': { x: 122, y: 201, cy: -62, shade: 56 },
  'nam-o': { x: 128, y: 203, cy: -70, shade: 52 },
  'bo-den': { x: 132, y: 202, cy: -70, shade: 44 },
  'oc-bac-thang': { x: 128, y: 204, cy: -62, shade: 74 },
};
const FOE: Readonly<Record<string, Spot>> = {
  'cu-la-ban': { x: 346, y: 162, cy: -52, shade: 26 },
  'nam-o': { x: 344, y: 166, cy: -56, shade: 34 },
  'bo-den': { x: 348, y: 151, cy: -46, shade: 34 },
  'oc-bac-thang': { x: 346, y: 166, cy: -46, shade: 50 },
  'loi-gai': { x: 344, y: 162, cy: -50, shade: 46 },
  'me-re-nguoc': { x: 330, y: 178, cy: -64, shade: 62 },
};
const FLOATS_UP: ReadonlySet<string> = new Set(['bo-den', 'cu-la-ban']); // bay lơ lửng
const ROOTED: ReadonlySet<string> = new Set(['loi-gai', 'me-re-nguoc']);
/** Tâm đèn của Bọ Đèn, tính từ chân. */
const LAMP: Readonly<Record<Facing, P2>> = { sau: [-42, -114], truoc: [33, -68] };
/** Hai đèn lồng trong nền. */
const LANTERNS: readonly P2[] = [[181, 62], [266, 59]];
/** Thác chảy ngược: ô nền cuộn lên. */
const FALL = { x: 237, y: 46, w: 26, h: 52 } as const;

type Style = 'lao' | 'tia' | 'gio' | 'bao-tu' | 're' | 'song';
const INTENT_STYLE: Readonly<Record<string, Style>> = {
  'hat-bao-tu': 'bao-tu', 'bao-tu-gai': 'bao-tu', 'quet-vo': 'lao', 'huc-vo': 'lao', 'vo-canh': 'gio', 'gio-quat': 'gio',
  'quet-sang-gai': 'tia', 'tia-gai': 'tia', 'ruoc-re': 're', 'dap-re': 're', 'quet-re': 'song',
};

const WARM = ['org', 'yel'] as const satisfies readonly Hue[];
const PINK = ['wine', 'cor'] as const satisfies readonly Hue[];
const FIRE = ['org', 'gold', 'yel', 'wht'] as const satisfies readonly Hue[];
const ROSE = ['wine', 'cor', 'pch', 'wht'] as const satisfies readonly Hue[];

/** Vị trí và dáng của một con trong khung hình này. */
interface Body {
  x: number; y: number; lean: number; squash: number;
  /** Phần còn lại khi tan biến. */
  keep: number;
  /** Cỡ hiện ra khi đổi pet. */
  scale: number;
  flash: boolean; attack: number; hurt: number;
  /** Bóng mờ kéo theo khi lao: vị trí cũ. */
  trail: P2 | null;
}

export class DuelStage implements DuelStageView {
  readonly el = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;
  private readonly r = new Raster();
  private readonly rigs = new Map<string, PetRig>();
  private base: Uint8Array | null = null;
  private image!: ImageData;
  private out!: Uint32Array;
  private view!: PixelView;
  private pending = 0;
  private disposed = false;
  /** Máy bật giảm chuyển động: không rung, không chớp nền. */
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly onResize = (): void => this.resize();

  constructor(duel: DuelState, scene: DuelScene) {
    this.el.className = 'dcd-stage';
    this.el.append(this.canvas);
    this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.resize();
    window.addEventListener('resize', this.onResize);
    this.track('nền', loadBitmap(BACKDROP[scene]).then((b) => { this.base = b.px; }));
    for (const uid of duel.team) {
      const sp = duel.fighters[uid]?.speciesId;
      if (sp) this.load(sp, 'sau', 'thuong');
    }
    for (const f of duel.foes) this.load(f.speciesId, 'truoc', f.variant);
  }

  /** Mọi hình cần cho khung hình đầu đã sẵn sàng. */
  get ready(): boolean {
    return this.pending === 0;
  }

  private track(what: string, job: Promise<void>): void {
    this.pending++;
    job.catch((e: unknown) => console.error('[tran-1v1]', what, e)).finally(() => { this.pending--; });
  }
  private load(speciesId: string, facing: Facing, variant: EnemyVariant): void {
    const key = `${speciesId}/${facing}/${variant}`;
    if (this.rigs.has(key)) return;
    this.track(`pet ${key}`, loadRig(speciesId, facing, variant).then((s) => { this.rigs.set(key, s); }));
  }

  private resize(): void {
    const v = duelView();
    const { dpr } = v;
    this.view = v;
    this.canvas.width = v.w;
    this.canvas.height = v.h;
    Object.assign(this.canvas.style, { left: `${v.ox / dpr}px`, top: `${v.oy / dpr}px`, width: `${(v.w * v.k) / dpr}px`, height: `${(v.h * v.k) / dpr}px` });
    this.image = this.ctx.createImageData(v.w, v.h);
    this.out = new Uint32Array(this.image.data.buffer);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.removeEventListener('resize', this.onResize);
    this.el.remove();
    this.rigs.clear();
  }

  draw(f: DuelFrame): void {
    if (!this.base) return;
    const { r } = this;
    r.copy(this.base);
    this.waterfall(f.t);
    for (const [i, p] of LANTERNS.entries()) r.glow(p[0], p[1], 11 + 2.2 * Math.sin(f.t * 3 + i * 2), LIT);
    this.risingDew(f.t, f.scene);

    const e = f.beat?.main ?? null;
    const hit = f.beat?.hit ?? 0;
    const since = f.bt - hit;
    const own = this.ownBody(f);
    const foe = this.foeBody(f);
    const power = this.calm ? 0 : shakePower(e);
    if (power > 2 && since >= 0 && since < 0.06) r.remap(LIT);
    else if (this.dimmed(f)) r.remap(DARK);
    if (foe) this.shadow(foe, this.foeSpot(f), f);
    if (own) this.shadow(own, this.ownSpot(f), f);
    this.spikes(f, 'sau');
    this.drawFoe(f, foe);
    this.fxBehindOwn(f, own, foe);
    this.drawOwn(f, own);
    this.spikes(f, 'truoc');
    this.fxFront(f, own, foe);
    this.guardShield(f, own);
    this.petals(f.t, f.scene);
    this.floatTexts(f);

    const shake = power > 0 && since >= 0 && since < 0.3 ? (1 - since / 0.3) * power : 0;
    r.present(this.out, this.view.w, this.view.h, Math.round(Math.cos(f.t * 77) * shake), Math.round(Math.sin(f.t * 90) * shake * 0.75));
    this.ctx.putImageData(this.image, 0, 0);
  }

  // ---------- vị trí hai bên ----------

  private ownSpot(f: DuelFrame): Spot {
    return OWN[f.shown.fighters[f.shown.active]?.speciesId ?? ''] ?? OWN['nam-o']!;
  }
  private foeSpot(f: DuelFrame): Spot {
    return FOE[f.shown.foes[f.shown.foeIndex]?.speciesId ?? ''] ?? FOE['nam-o']!;
  }

  private ownBody(f: DuelFrame): Body | null {
    const e = f.beat?.main;
    if (f.gone.ta && e?.kind !== 'doi-pet') return null;
    const at = this.ownSpot(f);
    const b: Body = { x: at.x, y: at.y, lean: 0, squash: 1, keep: 1, scale: 1, flash: false, attack: 0, hurt: 0, trail: null };
    if (!e || !f.beat) return b;
    const { hit, dur } = f.beat;
    const t = f.bt;
    if (e.kind === 'pet-danh') {
      if (e.via === 'ky-nang') {
        // Vươn người tụ lực, rồi bung ngược lại lúc phóng.
        b.attack = ease(0.1, 0.55, t) * (1 - ease(hit - 0.38, hit - 0.2, t)) - hold(hit - 0.36, hit - 0.2, hit, hit + 0.35, t) * 0.7;
        b.x += hold(hit - 0.36, hit - 0.2, hit, hit + 0.4, t) * 12;
      } else {
        const go = ease(0.2, hit - 0.04, t) * (1 - ease(hit + 0.14, dur - 0.25, t));
        b.attack = hold(0.02, 0.2, 0.3, hit, t) - hold(hit - 0.14, hit, hit + 0.1, hit + 0.4, t) * 0.8;
        b.x += go * 92 - hold(0, 0.12, 0.16, 0.28, t) * 9;
        b.y -= go * 22 + Math.sin(go * Math.PI) * 12;
        b.lean = go * 5;
        if (t > 0.2 && t < hit + 0.05) b.trail = [b.x - 26 * go, b.y + 6 * go];
      }
    } else if (e.kind === 'dich-danh' || e.kind === 'gai-dam') {
      const h = t < hit ? 0 : 1 - ease(hit + 0.1, hit + 0.55, t);
      b.hurt = h * (f.guard ? 0.35 : 1);
      b.x -= b.hurt * 11;
      if (b.hurt > 0.5) b.x += Math.sin(t * 75) * 2;
      b.lean = -b.hurt * 4;
      b.flash = !f.guard && t >= hit && t < hit + 0.06;
    } else if (e.kind === 'pet-phong-thu') {
      b.attack = hold(0.05, hit, hit + 0.2, dur, t) * 0.5;
    } else if (e.kind === 'pet-guc') {
      const k = ease(0.05, dur * 0.85, t);
      b.lean = -k * 14;
      b.y += k * 22;
      b.squash = 1 - k * 0.12;
      b.keep = 1 - ease(0.3, dur * 0.85, t);
      b.hurt = 0.6;
    } else if (e.kind === 'doi-pet') {
      if (t < hit && e.reason === 'thay-pet-guc') return null;
      const k = t < hit ? 1 - ease(hit - 0.27, hit, t) : ease(hit + 0.12, hit + 0.3, t);
      const land = Math.max(0, t - hit - 0.26);
      b.squash = t < hit ? 1 : 1 - Math.max(0, Math.sin(land * 15)) * 0.16 * Math.exp(-land * 6);
      b.scale = Math.max(0.05, k);
      b.y -= (1 - k) * 34;
      b.flash = k < 0.98;
      if (k < 0.04) return null;
    }
    return b;
  }

  private foeBody(f: DuelFrame): Body | null {
    if (f.gone.dich) return null;
    const foe = f.shown.foes[f.shown.foeIndex];
    if (!foe) return null;
    const at = this.foeSpot(f);
    const b: Body = {
      x: at.x, y: at.y + (FLOATS_UP.has(foe.speciesId) ? Math.sin(f.t * 3.1) * 2.4 : 0), lean: 0, squash: 1, keep: 1, scale: 1, flash: false, attack: 0, hurt: 0, trail: null,
    };
    const e = f.beat?.main;
    if (!e || !f.beat) return b;
    const { hit, dur } = f.beat;
    const t = f.bt;
    if (e.kind === 'pet-danh' || e.kind === 'phan-don') {
      b.hurt = t < hit ? 0 : (1 - ease(hit + 0.12, hit + 0.6, t)) * (e.kind === 'pet-danh' && e.via === 'ky-nang' ? 1 : 0.7);
      b.x += b.hurt * 13 + (b.hurt > 0.4 ? Math.sin(t * 75) * 2 : 0);
      b.y -= b.hurt * 7;
      b.lean = b.hurt * 7;
      b.flash = t >= hit && t < hit + 0.08;
    } else if (e.kind === 'dich-danh') {
      const style = INTENT_STYLE[e.intentId] ?? 'lao';
      b.attack = hold(0.1, hit * 0.7, hit + 0.02, hit + 0.45, t);
      if (style === 'lao') {
        const go = ease(hit - 0.34, hit, t) * (1 - ease(hit + 0.15, dur - 0.1, t));
        b.x += hold(0.1, 0.35, 0.5, 0.66, t) * 10 - go * 104;
        b.y += go * 26 - Math.sin(go * Math.PI) * 16;
        b.lean = -go * 8;
        if (t > hit - 0.3 && t < hit + 0.05) b.trail = [b.x + 24 * go, b.y - 6 * go];
      } else if (style === 're' || style === 'song') {
        b.y -= hold(0.1, hit * 0.6, hit - 0.12, hit, t) * 13;
        b.squash = 1 - hold(hit - 0.02, hit + 0.05, hit + 0.1, hit + 0.4, t) * 0.1;
      } else {
        b.y -= b.attack * 4;
      }
    } else if (e.kind === 'dich-chuan-bi') {
      b.attack = hold(0.05, hit, hit + 0.15, dur, t);
      b.y -= b.attack * 4;
    } else if (e.kind === 'dich-choang') {
      b.lean = Math.sin(t * 7) * 5;
      b.hurt = 0.5;
    } else if (e.kind === 'doi-giai-doan') {
      b.attack = hold(0.1, hit, hit + 0.3, dur, t);
      b.x += Math.sin(t * 80) * hold(0, 0.3, hit, hit + 0.2, t) * 2.4;
      b.y -= b.attack * 6;
      b.flash = t >= hit && t < hit + 0.1;
    } else if (e.kind === 'dich-guc') {
      const g = ease(0.1, 0.7, t);
      b.hurt = 1;
      b.lean = g * 12;
      b.y -= g * 9;
      b.flash = t > 0.3;
      b.keep = 1 - ease(0.4, 0.85, t);
    } else if (e.kind === 'dich-vao') {
      const g = ease(0.05, 0.45, t);
      const land = Math.max(0, t - 0.42);
      b.x += (1 - g) * 190;
      b.y -= Math.sin(g * Math.PI) * 28;
      b.squash = 1 - Math.max(0, Math.sin(land * 15)) * 0.14 * Math.exp(-land * 6);
    }
    return b;
  }

  private drawPet(key: string, speciesId: string, facing: Facing, t: number, b: Body): void {
    const rig = this.rigs.get(key);
    if (!rig) return;
    const shut = b.hurt > 0.35 || t % 2.9 < 0.12;
    const bmp = rig.compose(poseOf(speciesId, facing, t, b.attack, b.hurt), b.lean, b.squash, shut);
    const at = (x: number, y: number): P2 => [Math.round(x) - FOOT.x, Math.round(y) - FOOT.y];
    if (b.trail) this.r.blit(bmp, ...at(...b.trail), { solid: 'pch', keep: 0.4 });
    if (facing === 'truoc' && ROOTED.has(speciesId) && b.keep === 1) { // viền sáng để thân rễ tối tách khỏi nền hang
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1]] as const) this.r.blit(bmp, ...at(b.x + dx, b.y + dy), { solid: 'cor' });
    }
    this.r.blit(bmp, ...at(b.x, b.y), { solid: b.flash ? 'wht' : null, keep: b.keep, scale: b.scale, cx: FOOT.x, cy: FOOT.y - 60 });
  }

  private drawOwn(f: DuelFrame, b: Body | null): void {
    if (!b) return;
    const sp = f.shown.fighters[f.shown.active]?.speciesId ?? ''; // đang đổi pet: con cũ tới lúc đổi, rồi con mới
    this.drawPet(`${sp}/sau/thuong`, sp, 'sau', f.t, b);
  }

  private drawFoe(f: DuelFrame, b: Body | null): void {
    const foe = f.shown.foes[f.shown.foeIndex];
    if (!b || !foe) return;
    const { r } = this;
    if (foe.speciesId === 'bo-den') { // quầng đèn sau lưng
      const lp = this.lamp(b, 'truoc');
      r.glow(lp[0], lp[1], 17 + 2 * Math.sin(f.t * 4), LIT, 12);
    }
    this.drawPet(`${foe.speciesId}/truoc/${foe.variant}`, foe.speciesId, 'truoc', f.t, b);
    const kind = f.beat?.main.kind;
    if (kind === 'dich-choang') {
      const top = b.y + this.foeSpot(f).cy * 1.9;
      for (let i = 0; i < 4; i++) {
        const a = f.t * 4 + (i * Math.PI) / 2;
        inkStar(r, b.x + Math.cos(a) * 28, top + Math.sin(a) * 7, 6, 2.6, 5, a, 'yel');
      }
    } else if (kind === 'dich-guc') {
      for (let i = 0; i < 26; i++) {
        const q = clamp((f.bt - 0.3 - rs(i) * 0.15) / 0.55);
        if (q > 0 && q < 1) spark(r, b.x + (rs(i + 3) - 0.5) * 84, b.y - rs(i + 5) * 104 - q * 48, Math.round(4 * (1 - q)), i % 2 ? 'yel' : 'gold');
      }
    }
  }

  // ---------- chiêu ----------

  private lamp(b: Body, facing: Facing): P2 {
    return [b.x + LAMP[facing][0], b.y + LAMP[facing][1]];
  }

  private dimmed(f: DuelFrame): boolean {
    const e = f.beat?.main;
    if (!e || !f.beat) return false;
    const { hit, dur } = f.beat;
    if (e.kind === 'pet-danh') return e.via === 'ky-nang' && f.bt > 0.3 && f.bt < hit;
    if (e.kind === 'dich-danh') return f.bt > 0.3 && f.bt < hit;
    return e.kind === 'doi-giai-doan' && f.bt > 0.2 && f.bt < dur - 0.4;
  }

  /** Phần chiêu nằm sau pet ta: đòn của địch bay tới. */
  private fxBehindOwn(f: DuelFrame, own: Body | null, foe: Body | null): void {
    const e = f.beat?.main;
    if (!e || !f.beat || !foe || e.kind !== 'dich-danh' || !own) return;
    const { r } = this;
    const t = f.bt;
    const { hit } = f.beat;
    const hang = f.scene === 'hang';
    const spot = this.foeSpot(f);
    const fc: P2 = [foe.x, foe.y + spot.cy];
    const oc = this.ownCenter(f);
    const style = INTENT_STYLE[e.intentId] ?? 'lao';
    if (style === 'tia') {
      const lp = this.lamp(foe, 'truoc');
      const ch = hold(0.12, hit - 0.3, hit - 0.05, hit + 0.25, t);
      if (t < hit) gather(r, lp[0], lp[1], t, ch, 62, hang ? ['pch', 'wht'] : ['yel', 'wht']);
      charge(r, lp[0], lp[1], t, ch, hang ? ['wine', 'cor'] : ['org', 'yel']);
    } else if (style === 'gio') {
      gather(r, fc[0], fc[1], t, hold(0.1, 0.4, hit - 0.35, hit - 0.2, t), 64, ['lite', 'wht']);
    } else if (style === 'bao-tu') {
      gather(r, fc[0], fc[1] - 20, t, hold(0.1, 0.4, hit - 0.5, hit - 0.35, t), 52, hang ? ['cor', 'pch'] : ['org', 'lite']);
    } else if (style === 're') {
      groundRing(r, own.x, 203, 24 + 62 * ease(0.2, hit - 0.1, t), 4, hang ? 'cor' : 'gold', hold(0.2, 0.4, hit - 0.1, hit, t));
      for (let i = 0; i < 6; i++) {
        const at = hit - 0.1 + rs(i) * 0.08;
        thorn(r, own.x - 78 + i * 30, 205 + (i % 2) * 5, 110 + rs(i + 3) * 46, (i - 2.5) * 9, hold(at, at + 0.1, hit + 0.35, hit + 0.62, t), ROOT);
      }
    } else if (style === 'song') {
      for (let i = 0; i < 11; i++) {
        const at = hit - 0.5 + i * 0.05;
        const q = i / 10;
        thorn(r, mix(foe.x - 14, 74, q), mix(foe.y + 5, 200, q), mix(24, 66, q), -7 - 9 * q, hold(at, at + 0.1, at + 0.32, at + 0.55, t), THORN);
        thorn(r, mix(foe.x + 12, 196, q), mix(foe.y + 9, 212, q), mix(20, 58, q), 7, hold(at + 0.03, at + 0.13, at + 0.34, at + 0.56, t), THORN);
      }
    }
    // Vật bay từ địch tới ta
    if (style === 'gio') {
      for (let i = 0; i < 3; i++) {
        const q = clamp((t - (hit - 0.42) - i * 0.07) / 0.36);
        if (q <= 0 || q >= 1) continue;
        const p = mixP(fc, [oc[0] + 26, oc[1] + (i - 1) * 20], q);
        slash(r, p[0], p[1], mix(20, 48, q), Math.PI, 2.3, mix(8, 18, q), hang ? ['v2', 'pinkv', 'wht'] : ['gold', 'lite', 'wht']);
      }
    } else if (style === 'bao-tu') {
      for (let i = 0; i < 9; i++) {
        const q = clamp((t - (hit - 0.55) - rs(i) * 0.1) / 0.46);
        if (q <= 0 || q >= 1) continue;
        const p = mixP([fc[0], fc[1] - 20], [oc[0] + 14 + (rs(i + 4) - 0.5) * 64, oc[1] + (rs(i + 8) - 0.5) * 52], q);
        const y = p[1] - Math.sin(q * Math.PI) * (40 + rs(i + 2) * 32);
        const R = 4 + rs(i + 6) * 3 + q * 4;
        r.disc(p[0], y, R + 1.5, 'ink');
        r.disc(p[0], y, R, hang ? 'wine' : 'org');
        r.disc(p[0] - R * 0.15, y - R * 0.15, R * 0.75, hang ? 'cor' : 'gold');
        r.disc(p[0] - R * 0.35, y - R * 0.4, R * 0.32, 'wht');
      }
    }
  }

  private ownCenter(f: DuelFrame): P2 {
    const s = this.ownSpot(f);
    return [s.x + 6, s.y + s.cy];
  }

  private fxFront(f: DuelFrame, own: Body | null, foe: Body | null): void {
    const e = f.beat?.main;
    if (!e || !f.beat) return;
    const { r } = this;
    const t = f.bt;
    const { hit, dur } = f.beat;
    const spot = this.foeSpot(f);
    const fc: P2 = [spot.x, spot.y + spot.cy];
    const oc = this.ownCenter(f);
    const fr = Math.floor(t * 25);
    if (e.kind === 'pet-danh') {
      const sp = f.shown.fighters[e.uid]?.speciesId;
      if (e.via === 'ky-nang' && sp === 'bo-den' && own) {
        const lp = this.lamp(own, 'sau');
        const ch = hold(0.12, hit - 0.3, hit - 0.05, hit + 0.25, t);
        if (t < hit) gather(r, lp[0], lp[1], t, ch, 72, ['yel', 'wht', 'gold'], 22);
        charge(r, lp[0], lp[1], t, ch * 1.25, WARM);
        beam(r, lp, fc, t, hit, 1.15, FIRE);
      } else if (e.via === 'ky-nang') this.spinNeedle(t, hit, fc);
      else {
        const q = t - hit + 0.06;
        if (q > 0 && q < 0.26) {
          const a = mix(-2.2, 0.9, ease(0, 0.14, q));
          slash(r, fc[0], fc[1], 54, a, 2.4 * (1 - ease(0.14, 0.26, q) * 0.7), 19 * (1 - ease(0.12, 0.26, q)), ['org', 'yel', 'wht']);
        }
      }
      if (e.via === 'ky-nang' && t > hit - 0.02 && t < hit + 0.12) speedLines(r, fc[0], fc[1], 92, 'crm', fr);
      burst(r, fc[0], fc[1], t - hit, e.via === 'ky-nang' ? 22 : 16, e.elementCounter ? ['v2', 'yel'] : WARM);
      if (f.beat.events.some((q) => q.kind === 'vo-giap' || q.kind === 'mat-giap')) this.shards(fc, t - hit);
    } else if (e.kind === 'phan-don') {
      burst(r, fc[0], fc[1], t - hit, 16, ['t1', 't3']);
      const q = clamp(t / hit);
      if (q < 1) for (let i = 0; i < 6; i++) {
        const p = mixP(oc, fc, clamp(q * 1.2 - i * 0.05));
        inkStar(r, p[0], p[1] + (i - 3) * 5, 8, 2.4, 2, 2.7, 't2');
      }
    } else if (e.kind === 'dich-danh') {
      const hang = f.scene === 'hang';
      const at: P2 = [oc[0] + 18, oc[1] - 2];
      if (own && foe && INTENT_STYLE[e.intentId] === 'tia') beam(r, this.lamp(foe, 'truoc'), at, t, hit, 1, hang ? ROSE : FIRE);
      if (!f.guard && t > hit - 0.02 && t < hit + 0.1) speedLines(r, at[0], at[1], 96, 'crm', fr);
      if (INTENT_STYLE[e.intentId] === 're') {
        for (let i = 0; i < 4; i++) {
          const from = hit - 0.06 + rs(i + 20) * 0.06;
          thorn(r, oc[0] - 58 + i * 38, 211 + (i % 2) * 4, 46 + rs(i + 13) * 26, (i - 1.5) * 8, hold(from, from + 0.08, hit + 0.35, hit + 0.62, t), ROOT);
        }
      }
      burst(r, at[0], at[1], t - hit, f.guard ? 15 : 24, f.guard ? ['g4', 'g6'] : hang ? PINK : WARM);
    } else if (e.kind === 'gai-dam') {
      burst(r, oc[0], oc[1] + 44, t - hit, 16, PINK);
    } else if (e.kind === 'dich-chuan-bi') {
      this.prepare(e.intentId, t, hit, dur, foe, fc);
    } else if (e.kind === 'doi-giai-doan') {
      gather(r, fc[0], fc[1], t, hold(0.05, 0.4, hit - 0.1, hit, t), 104, ['cor', 'pch', 'wht'], 30);
      if (t > hit) {
        const q = (t - hit) / 0.7;
        groundRing(r, spot.x, spot.y, 34 + q * 210, 9 * (1 - q), 'pch', 1 - q);
        if (q < 0.25) speedLines(r, fc[0], fc[1], 96, 'pch', fr);
      }
      burst(r, fc[0], fc[1], t - hit, 30, PINK);
    } else if (e.kind === 'doi-pet') this.swapFx(t, hit, this.ownSpot(f));
    else if (e.kind === 'dich-vao') {
      const q = (t - 0.4) / 0.4;
      if (q > 0 && q < 1) groundRing(r, spot.x, spot.y, 20 + q * 54, 5 * (1 - q), 'crm', 1 - q);
    }
  }

  private spinNeedle(t: number, hit: number, to: P2): void {
    if (t < 0.18 || t >= hit) return;
    const { r } = this;
    const from: P2 = [214, 108];
    const g = ease(0.18, 0.7, t);
    const fly = clamp((t - (hit - 0.3)) / 0.3) ** 1.6;
    const at = (q: number): P2 => [mix(from[0], to[0], q), mix(from[1], to[1], q) - Math.sin(q * Math.PI) * 9];
    const [x, y] = at(fly);
    const a = t * 7 + g * g * t * 9;
    if (fly === 0) gather(r, x, y, t, 1, 48, ['yel', 'wht', 'org'], 16);
    else for (let i = 7; i > 0; i--) {
      const p = at(Math.max(0, fly - i * 0.06));
      r.star(p[0], p[1], 15 - i * 1.6, 5, 3, a - i * 0.5, i % 2 ? 'org' : 'gold');
    }
    const R = 25 * g;
    r.ring(x, y, R + 1.5, 5.5 * g + 1, 'ink');
    r.ring(x, y, R, 3.4 * g, 'gold');
    r.ring(x, y, R, 1.6, 'crm', 1, (q) => q < -0.785 || q > 2.356);
    for (let i = 0; i < 4; i++) {
      const b = (i * Math.PI) / 2;
      r.star(x + Math.cos(b) * R, y + Math.sin(b) * R, 4.5 * g, 2 * g, 2, b, 'yel');
    }
    needle(r, x, y, g * 0.95, a);
  }

  private shards(at: P2, t: number): void {
    if (t < 0 || t > 0.8) return;
    const k = t / 0.8;
    for (let i = 0; i < 12; i++) {
      const a = rs(i + 60) * 6.283;
      const d = 20 + k * (46 + rs(i) * 58);
      inkStar(this.r, at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d + k * k * 52, 8 * (1 - k * 0.6), 3, 3, a + k * 9, i % 2 ? 'cor' : 'wine');
    }
  }

  private prepare(intentId: string, t: number, hit: number, dur: number, foe: Body | null, fc: P2): void {
    const { r } = this;
    const g = hold(0.05, hit, hit + 0.15, dur, t);
    const thorny = intentId.startsWith('gai-');
    if (foe) groundRing(r, foe.x, foe.y, 26 + ease(0, hit, t) * 30, 3, thorny ? 'cor' : 'yel', g);
    if (intentId === 'xoe-tan') {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 6.283 + t * 1.4;
        const R = 20 + ease(0, hit, t) * 56;
        if (g > 0.1) inkStar(r, fc[0] + Math.cos(a) * R, fc[1] + Math.sin(a) * R * 0.5, 5 * g + 1, 2.2, 2, a, i % 2 ? 'g3' : 'g5');
      }
    } else gather(r, fc[0], fc[1], t, g, 76, thorny ? ['cor', 'pch'] : ['yel', 'wht'], 24);
    if (thorny) for (let i = 0; i < 5; i++) {
      const q = clamp((t - 0.25 - i * 0.04) / 0.35);
      if (q <= 0 || q >= 1) continue;
      const p = mixP(fc, [60 + i * 36, 204], q);
      inkStar(r, p[0], p[1] - Math.sin(q * Math.PI) * 44, 9, 2.8, 2, 2.4 + q, i % 2 ? 'pch' : 'cor');
    }
  }

  private swapFx(t: number, hit: number, at: Spot): void {
    const { r } = this;
    const sw = hold(Math.max(0, hit - 0.12), hit + 0.08, hit + 0.12, hit + 0.32, t);
    if (sw > 0.05) {
      const y = 134 - Math.sin(ease(hit - 0.1, hit + 0.25, t) * Math.PI) * 18;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.283 + t * 5;
        spark(r, at.x + Math.cos(a) * 38 * sw, y + Math.sin(a) * 26 * sw, 2, i % 2 ? 'org' : 'yel');
      }
      inkStar(r, at.x, y, 38 * sw, 15 * sw, 8, t * 4, 'org');
      r.star(at.x, y, 30 * sw, 13 * sw, 8, t * 4, 'yel');
      r.disc(at.x, y, 12 * sw, 'wht');
    }
    const k = (t - hit - 0.15) / 0.7;
    if (k <= 0 || k >= 1) return;
    groundRing(r, at.x, at.y, 46 + k * 96, 7 * (1 - k), 'crm', 1 - k);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283;
      const s = Math.max(1, Math.round(4 * (1 - k)));
      r.rect(at.x + Math.cos(a) * (54 + k * 74), at.y - 20 + Math.sin(a) * 18 - Math.sin(k * Math.PI) * (28 + rs(i) * 48), s, s, (['cor', 'g5', 'yel'] as const)[i % 3]!);
    }
  }

  /** Khiên: vòm sáng trước pet ta. Tán Che vòm lá xanh, Vỏ Xoắn vòm tinh thể, Phòng thủ thường vòm vàng. */
  private guardShield(f: DuelFrame, own: Body | null): void {
    if (!own) return;
    const { r } = this;
    const e = f.beat?.main;
    const rising = e?.kind === 'pet-phong-thu';
    if (!f.guard && !rising) return;
    const via = rising ? e.via : f.guard;
    const crystal = f.shown.fighters[f.shown.active]?.speciesId === 'oc-bac-thang';
    const k = rising ? ease(0.05, f.beat!.hit, f.bt) : 1;
    if (k < 0.1) return;
    const [edge, lit]: readonly [Hue, Hue] = via === 'phong-thu' ? ['gold', 'crm'] : crystal ? ['t1', 't3'] : ['g4', 'g6'];
    const at = this.ownSpot(f);
    const x = at.x + 14;
    const y = at.y + at.cy;
    const R = 84 * k;
    const arc = (a0: number, a1: number) => (a: number): boolean => a > a0 && a < a1;
    // Mặt khiên: chấm thưa chạy theo nhịp để vẫn thấy pet bên trong.
    const wave = Math.floor(f.t * 10);
    for (let v = -R; v <= R; v += 4) for (let u = -R; u <= R; u += 4) {
      const d = Math.hypot(u, v);
      if (d < R * 0.62 || d > R - 6 || !arc(-1.7, 1.25)(Math.atan2(v, u))) continue;
      const px = Math.round(x + u) + ((Math.round(v) >> 2) & 1) * 2;
      r.dot(px, y + v, (Math.round(u + v) >> 2) % 6 === wave % 6 ? 'wht' : lit);
    }
    r.ring(x, y, R + 1.5, 7, 'ink', 1, arc(-1.75, 1.3));
    r.ring(x, y, R, 4, edge, 1, arc(-1.7, 1.25));
    r.ring(x, y, R, 1.6, lit, 1, arc(-1.55, 0.6));
    for (let i = 0; i < 7; i++) {
      const a = -1.6 + i * 0.44 + Math.sin(f.t * 1.5) * 0.05;
      const px = x + Math.cos(a) * (R - 2);
      const py = y + Math.sin(a) * (R - 2);
      if (via === 'ky-nang' && !crystal) inkStar(r, px, py, 11 * k, 4 * k, 2, a, i % 2 ? 'g4' : 'g5');
      else inkStar(r, px, py, 7 * k, 3 * k, 4, 0, lit);
    }
  }

  /** Gai bám sân phía ta: hai hàng, trước và sau pet. */
  private spikes(f: DuelFrame, row: 'sau' | 'truoc'): void {
    if (f.shown.spikes <= 0) return;
    const e = f.beat;
    const grow = e && e.events.some((q) => q.kind === 'gai-dat') ? ease(e.hit, e.hit + 0.25, f.bt) : 1;
    const n = row === 'sau' ? 8 : 6;
    for (let i = 0; i < n; i++) {
      const x = row === 'sau' ? 34 + i * 27 : 176 + i * 17;
      const y = row === 'sau' ? 186 + (i % 2) * 4 : 212 - (i % 2) * 5;
      thorn(this.r, x, y, 17 + rs(i + (row === 'sau' ? 0 : 9)) * 12, (rs(i + 5) - 0.5) * 13, grow, THORN);
    }
  }

  // ---------- bối cảnh sống ----------

  private shadow(b: Body, at: Spot, f: DuelFrame): void {
    if (b.keep < 0.5 || b.scale < 0.6) return;
    const hang = f.scene === 'hang';
    const w = at.shade * (1 - 0.06 * Math.sin(f.t * 3.1));
    this.r.disc(b.x, at.y, w, hang ? 'plum' : 'br2', at.shade * 0.11);
    this.r.disc(b.x, at.y, w * 0.68, hang ? 'ink' : 'br1', at.shade * 0.075);
  }

  /** Thác chảy ngược lên trời. */
  private waterfall(t: number): void {
    const base = this.base!;
    const up = Math.floor(t * 42) % FALL.h;
    for (let y = 0; y < FALL.h; y++) {
      const from = cellAt(FALL.x, FALL.y + ((y + up) % FALL.h));
      this.r.px.set(base.subarray(from, from + FALL.w), cellAt(FALL.x, FALL.y + y));
    }
  }

  /** Giọt sương rơi ngược; trong hang là đốm phấn hồng. */
  private risingDew(t: number, scene: DuelScene): void {
    const { r } = this;
    for (let i = 0; i < 20; i++) {
      const x = Math.floor(-100 + rs(i) * 680 + Math.sin(t + i) * 3);
      const y = Math.floor(230 - ((rs(i + 40) * 280 + t * (16 + rs(i + 7) * 18)) % 285));
      if (scene === 'hang') {
        r.rect(x, y, 2, 2, i % 2 ? 'pch' : 'pinkv');
        continue;
      }
      r.rect(x - 1, y, 3, 3, 'wht');
      r.rect(x, y + 3, 1, 3, 't3');
      r.rect(x + 1, y + 1, 1, 2, 'sky');
      r.dot(x, y + 2, 't2');
    }
  }

  /** Cánh hoa bay ngang. */
  private petals(t: number, scene: DuelScene): void {
    const cols: readonly Hue[] = scene === 'hang' ? ['cor', 'pch', 'pinkv'] : ['cor', 'pch', 'org', 'yel', 'g5'];
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(((rs(i + 60) * WORLD.w + t * (9 + rs(i) * 13) + Math.sin(t * 1.6 + i) * 7) % WORLD.w) - 104);
      const y = Math.floor(((rs(i + 70) * WORLD.h + t * (11 + rs(i + 4) * 13)) % WORLD.h) - 57);
      const c = cols[i % cols.length]!;
      const flip = Math.floor(t * 4 + i) % 2;
      this.r.rect(flip ? x : x + 1, y, flip ? 3 : 2, 1, c);
      this.r.rect(flip ? x + 1 : x, y + 1, flip ? 3 : 2, 1, c);
    }
  }

  /** Số sát thương và chữ nổi: bật lên, nảy nhẹ, nháy rồi tắt. */
  private floatTexts(f: DuelFrame): void {
    const spot = this.foeSpot(f);
    for (const n of f.floats) {
      const age = f.t - n.at;
      if (age < 0 || age > 1.1 || (age > 0.92 && Math.floor(age * 40) % 2)) continue;
      const tip = n.kind === 'tin';
      const big = tip ? 1 : age < 0.07 ? 3 : 2;
      const [top, low]: readonly [Hue, Hue] = tip ? ['yel', 'gold'] : n.kind === 'gai' ? ['pch', 'cor'] : n.side === 'ta' ? ['pch', 'cor'] : ['wht', 'yel'];
      const b = label(tip ? n.text : `-${n.text}`, big, top, low);
      if (!b) continue;
      const own = this.ownCenter(f);
      const x = n.side === 'dich' ? spot.x - 62 : own[0] + 62;
      const y = n.side === 'dich' ? spot.y + spot.cy + (tip ? 24 : 0) : own[1] - 30;
      const rise = 14 * ease(0, 0.35, age) - 5 * ease(0.35, 0.5, age) * (1 - ease(0.5, 0.6, age));
      this.r.blit(b, Math.round(x - b.w / 2), Math.round(Math.max(40, y - rise - b.h / 2)));
    }
  }
}

/** Độ rung lúc trúng đòn (texel). */
function shakePower(e: DuelEvent | null): number {
  switch (e?.kind) {
    case 'pet-danh': return e.via === 'ky-nang' ? 4 : 2;
    case 'dich-danh': return e.reductionPct > 0 ? 1.5 : 4;
    case 'doi-giai-doan': return 5;
    case 'phan-don':
    case 'gai-dam': return 1.5;
    default: return 0;
  }
}
