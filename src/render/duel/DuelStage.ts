import type { DuelEvent, DuelState } from '../../core/duel';
import type { EnemyVariant } from '../../core/data/types';
import type { DuelFrame, DuelScene, DuelStageView } from '../../game/duel-playback';
import {
  beam, burst, clamp, ease, gather, groundRing, hold, INK, mix, mixP, rs, slash, spear, speedLines, star, thorn,
} from './fx';
import type { Ctx, P2 } from './fx';
import { poseOf } from './poses';
import { GROUND, PetSprite } from './sprites';
import type { Facing } from './sprites';

// T-159. Sân trận 1v1 (T-157 vòng 2, A · Nắng vàng): canvas 2D, camera thấp sau lưng pet ta. Mọi khung hình chỉ phụ thuộc
// `DuelFrame`, nên tua hay dừng ở đâu cũng vẽ đúng. Sân chỉ đọc, không đổi trạng thái trận.

/** Khung thiết kế; nền rộng hơn mỗi bên để camera rung và lia không lộ mép. */
const W = 1280;
const H = 720;
const BG = { x: -60, y: -35, w: 1400, h: 790 } as const;
/** Bề ngang ít nhất luôn nhìn thấy, đủ cho cả hai pet. */
const MIN_VISIBLE_W = 1120;
const MAX_PIXEL_WIDTH = 2560;

const LAYERS = ['sky', 'mid', 'floor', 'side', 'near'] as const;
type Layer = (typeof LAYERS)[number];
const layerUrls = import.meta.glob<string>('../../assets/duel/*-{sky,mid,floor,side,near}.webp', { query: '?url', import: 'default', eager: true });
const layerUrl = (scene: DuelScene, l: Layer): string => layerUrls[`../../assets/duel/${scene}-${l}.webp`] ?? '';

interface Spot { x: number; y: number; s: number; /** Tâm thân, tính từ chân theo đơn vị thiết kế của pet. */ cy: number }
const OWN: Readonly<Record<string, Spot>> = {
  'cu-la-ban': { x: 330, y: 716, s: 0.665, cy: 400 },
  'nam-o': { x: 432, y: 676, s: 0.52, cy: 400 },
  'bo-den': { x: 430, y: 668, s: 0.53, cy: 380 },
  'oc-bac-thang': { x: 440, y: 684, s: 0.52, cy: 380 },
};
const FOE: Readonly<Record<string, Spot>> = {
  'cu-la-ban': { x: 846, y: 486, s: 0.39, cy: 400 },
  'nam-o': { x: 846, y: 506, s: 0.4, cy: 400 },
  'bo-den': { x: 846, y: 474, s: 0.385, cy: 380 },
  'oc-bac-thang': { x: 846, y: 512, s: 0.41, cy: 380 },
  'loi-gai': { x: 840, y: 500, s: 0.4, cy: 420 },
  'me-re-nguoc': { x: 800, y: 530, s: 0.52, cy: 460 },
};
const FLOATS_UP: ReadonlySet<string> = new Set(['bo-den', 'cu-la-ban']); // bay lơ lửng
/** Nơi phát tia của Bọ Đèn (tâm đèn), theo tọa độ thiết kế. */
const LAMP: Readonly<Record<Facing, P2>> = { sau: [222, 330], truoc: [640, 160] };

type Style = 'lao' | 'tia' | 'gio' | 'bao-tu' | 're' | 'song';
const INTENT_STYLE: Readonly<Record<string, Style>> = {
  'hat-bao-tu': 'bao-tu', 'bao-tu-gai': 'bao-tu', 'quet-vo': 'lao', 'huc-vo': 'lao', 'vo-canh': 'gio', 'gio-quat': 'gio',
  'quet-sang-gai': 'tia', 'tia-gai': 'tia', 'ruoc-re': 're', 'dap-re': 're', 'quet-re': 'song',
};

const WARM = ['#ff4f35', '#ffc83d'] as const;
const PINK = ['#d92a86', '#ff9ac6'] as const;
const THORN_COLS = ['#ff5fa2', '#c22a78', '#3a0d2c'] as const;
const LEAF_COLS = ['#a6e36f', '#3b9459', '#1f5a3d'] as const;
const RAY: Readonly<Record<DuelScene, string>> = { ngoai: '255,236,170', hang: '255,160,200' };

/** Vị trí và biến dạng của một con trong khung hình này. */
interface Body { x: number; y: number; s: number; sx: number; sy: number; rot: number; alpha: number; flash: number; attack: number; hurt: number }

export class DuelStage implements DuelStageView {
  readonly el = document.createElement('canvas');
  private readonly ctx: Ctx;
  private readonly layers = new Map<Layer, HTMLImageElement>();
  private readonly sprites = new Map<string, PetSprite>();
  private view = { k: 1, ox: 0, oy: 0 };
  private disposed = false;
  private readonly onResize = (): void => this.resize();

  constructor(duel: DuelState, scene: DuelScene) {
    this.el.className = 'dcd-stage';
    this.ctx = this.el.getContext('2d') as Ctx;
    this.resize();
    window.addEventListener('resize', this.onResize);
    for (const l of LAYERS) {
      const im = new Image();
      im.src = layerUrl(scene, l);
      im.decode().then(() => { if (!this.disposed) this.layers.set(l, im); }).catch((e: unknown) => console.error('[tran-1v1] nền', l, e));
    }
    // Pet ta nạp con đang đứng sân trước, địch theo thứ tự ra sân.
    const team = [duel.active, ...duel.team.filter((u) => u !== duel.active)];
    for (const uid of team) {
      const sp = duel.fighters[uid]?.speciesId;
      if (sp) this.load(sp, 'sau', 'thuong', OWN[sp]?.s ?? 0.5);
    }
    for (const f of duel.foes) this.load(f.speciesId, 'truoc', f.variant, (FOE[f.speciesId]?.s ?? 0.4) * 1.3);
  }

  /** Mọi hình cần cho khung hình đầu đã sẵn sàng. */
  get ready(): boolean {
    return this.layers.size === LAYERS.length && this.pending === 0;
  }
  private pending = 0;

  private load(speciesId: string, facing: Facing, variant: EnemyVariant, scale: number): void {
    const key = `${speciesId}/${facing}/${variant}`;
    if (this.sprites.has(key)) return;
    this.pending++;
    const res = Math.min(2, Math.max(0.5, scale * this.view.k));
    PetSprite.load(speciesId, facing, variant, res)
      .then((s) => { if (!this.disposed) this.sprites.set(key, s); })
      .catch((e: unknown) => console.error('[tran-1v1] pet', key, e))
      .finally(() => { this.pending--; });
  }

  private resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, MAX_PIXEL_WIDTH / Math.max(1, w));
    this.el.width = Math.max(1, Math.round(w * dpr));
    this.el.height = Math.max(1, Math.round(h * dpr));
    // Phủ kín màn; màn quá rộng thì cắt trời nhiều hơn mặt đất một chút. Màn hẹp hoặc dọc luôn thấy đủ hai bên, phần thừa
    // trên dưới để nền tối.
    const k = Math.min(Math.max(this.el.width / W, this.el.height / H), this.el.width / MIN_VISIBLE_W);
    const spare = this.el.height - H * k;
    this.view = { k, ox: (this.el.width - W * k) / 2, oy: spare * (spare > 0 ? 0.5 : 0.6) };
  }

  dispose(): void {
    this.disposed = true;
    window.removeEventListener('resize', this.onResize);
    this.el.remove();
    this.layers.clear();
    this.sprites.clear();
  }

  draw(f: DuelFrame): void {
    const x = this.ctx;
    const { k, ox, oy } = this.view;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.fillStyle = '#2a1238';
    x.fillRect(0, 0, this.el.width, this.el.height);
    x.save();
    if (oy > 0) {
      x.beginPath();
      x.rect(0, oy, this.el.width, H * k);
      x.clip();
    }

    const e = f.beat?.main ?? null;
    const hit = f.beat?.hit ?? 0;
    const own = this.ownBody(f);
    const foe = this.foeBody(f);

    // Camera: lia về phía đang ra đòn, rung lúc trúng.
    const toFoe = e?.kind === 'pet-danh' ? hold(0.05, hit * 0.5, hit + 0.35, f.beat!.dur, f.bt) : 0;
    const toOwn = e?.kind === 'dich-danh' ? hold(0.05, hit * 0.6, hit + 0.35, f.beat!.dur, f.bt) : 0;
    const power = shakePower(e);
    const since = f.bt - hit;
    const shake = power > 0 && since >= 0 && since < 0.4 ? (1 - since / 0.4) * power : 0;
    const zoom = 1 + toFoe * 0.055 + toOwn * 0.03;
    const pan = Math.sin(f.t * 0.45) * 7 - toFoe * 26 + toOwn * 20;
    const cam = (par: number): void => {
      x.setTransform(k, 0, 0, k, ox, oy);
      x.translate(W * 0.62 + Math.sin(f.t * 83) * shake, H * 0.5 + Math.cos(f.t * 71) * shake * 0.7);
      x.scale(zoom, zoom);
      x.translate(-W * 0.62 + pan * par, -H * 0.5 + Math.sin(f.t * 0.6) * par * 1.5);
    };
    const layer = (l: Layer, par: number): void => {
      const im = this.layers.get(l);
      cam(par);
      if (im) x.drawImage(im, BG.x, BG.y, BG.w, BG.h);
    };

    layer('sky', 0.25);
    layer('mid', 0.5);
    this.waterfall(x, f.t);
    layer('floor', 0.8);
    layer('side', 0.8);
    cam(0.85);
    this.risingRain(x, f.t, f.scene);

    const dim = this.dimming(f);
    if (dim > 0) {
      x.fillStyle = `rgba(40,12,52,${dim})`;
      x.fillRect(-120, -120, W + 240, H + 240);
    }
    if (foe) this.shadow(x, foe.x, foe.s, FOE[f.shown.foes[f.shown.foeIndex]!.speciesId]?.y ?? 500, 700);
    if (own) this.shadow(x, own.x, own.s, 690, 780);
    this.spikes(x, f, 'sau');
    this.drawFoe(x, f, foe);
    this.fxBehindOwn(x, f, own, foe);
    this.drawOwn(x, f, own);
    this.spikes(x, f, 'truoc');
    this.fxFront(x, f, own, foe);
    this.guardShield(x, f, own);

    layer('near', 2.2);
    cam(0);
    this.light(x, f.t, f.scene);
    const flash = power > 6 && since > -0.02 && since < 0.12 ? (since < 0.03 ? 0.2 : 0.2 * (1 - (since - 0.03) / 0.09)) : 0;
    if (flash > 0) {
      x.fillStyle = `rgba(255,248,224,${flash})`;
      x.fillRect(-120, -120, W + 240, H + 240);
    }
    cam(0.85);
    this.floatTexts(x, f);
    x.restore();
  }

  // ---------- vị trí hai bên ----------

  private ownBody(f: DuelFrame): Body | null {
    const e = f.beat?.main;
    const swapping = e?.kind === 'doi-pet';
    if (f.gone.ta && !swapping) return null;
    const sp = f.shown.fighters[f.shown.active]?.speciesId ?? '';
    const at = OWN[sp] ?? { x: 430, y: 680, s: 0.5, cy: 390 };
    const b: Body = { x: at.x, y: at.y + (FLOATS_UP.has(sp) ? Math.sin(f.t * 2.7) * 4 : 0), s: at.s, sx: 1, sy: 1, rot: 0, alpha: 1, flash: 0, attack: 0, hurt: 0 };
    if (!e || !f.beat) return b;
    const { hit, dur } = f.beat;
    const t = f.bt;
    if (e.kind === 'pet-danh') {
      if (e.via === 'ky-nang') {
        b.attack = hold(0.1, 0.55, hit - 0.25, hit + 0.3, t);
        b.x += b.attack * 16;
        b.y -= b.attack * 18;
      } else {
        const go = ease(0.16, hit, t) * (1 - ease(hit + 0.18, dur - 0.1, t));
        const foe = this.foeSpot(f);
        b.attack = hold(0.02, 0.2, hit, hit + 0.3, t);
        b.x = mix(b.x, foe.x - 170, go) - hold(0, 0.12, 0.16, 0.3, t) * 26;
        b.y = mix(b.y, foe.y + 26, go) - Math.sin(go * 3.14) * 70;
        b.s = mix(b.s, b.s * 0.66, go);
        b.rot = go * 7;
      }
    } else if (e.kind === 'dich-danh' || e.kind === 'gai-dam') {
      const h = t < hit ? 0 : 1 - ease(hit + 0.08, hit + 0.6, t);
      const keep = f.guard ? 0.35 : 1;
      b.hurt = h * keep;
      b.x -= b.hurt * 34;
      b.rot = -b.hurt * 4;
      b.flash = t >= hit && t < hit + 0.07 ? keep : 0;
    } else if (e.kind === 'pet-phong-thu') {
      b.attack = hold(0.05, hit, hit + 0.2, dur, t) * 0.6;
    } else if (e.kind === 'pet-guc') {
      const k = ease(0.05, dur * 0.85, t);
      b.rot = -k * 16;
      b.y += k * 90;
      b.alpha = 1 - ease(0.3, dur * 0.85, t);
      b.hurt = 0.6;
    } else if (e.kind === 'doi-pet') {
      const k = t < hit ? 1 - ease(hit - 0.27, hit, t) : ease(hit + 0.12, hit + 0.3, t);
      if (t < hit && e.reason === 'thay-pet-guc') return null;
      const jump = Math.max(0, t - hit - 0.12);
      const sq = t < hit ? 0 : Math.sin(jump * 17) * 0.15 * Math.exp(-jump * 5.5);
      b.s *= Math.max(0.02, k);
      b.sx = 1 - sq;
      b.sy = 1 + sq;
      b.y -= (1 - k) * 120;
      b.flash = 1 - k;
    }
    return b;
  }

  private foeSpot(f: DuelFrame): Spot {
    return FOE[f.shown.foes[f.shown.foeIndex]?.speciesId ?? ''] ?? { x: 850, y: 500, s: 0.4, cy: 400 };
  }

  private foeBody(f: DuelFrame): Body | null {
    if (f.gone.dich) return null;
    const foe = f.shown.foes[f.shown.foeIndex];
    if (!foe) return null;
    const at = this.foeSpot(f);
    const b: Body = { x: at.x, y: at.y + (FLOATS_UP.has(foe.speciesId) ? Math.sin(f.t * 2.2) * 7 : 0), s: at.s, sx: 1, sy: 1, rot: 0, alpha: 1, flash: 0, attack: 0, hurt: 0 };
    const e = f.beat?.main;
    if (!e || !f.beat) return b;
    const { hit, dur } = f.beat;
    const t = f.bt;
    if (e.kind === 'pet-danh' || e.kind === 'phan-don') {
      const big = e.kind === 'pet-danh' && e.via === 'ky-nang' ? 1 : 0.7;
      b.hurt = t < hit ? 0 : (1 - ease(hit + 0.08, hit + 0.6, t)) * big;
      b.x += b.hurt * 38 + Math.sin(t * 90) * b.hurt * 6;
      b.y -= b.hurt * 20;
      b.rot = b.hurt * 7;
      b.flash = t >= hit && t < hit + 0.07 ? 1 : 0;
    } else if (e.kind === 'dich-danh') {
      const style = INTENT_STYLE[e.intentId] ?? 'lao';
      b.attack = hold(0.1, hit * 0.7, hit + 0.02, hit + 0.45, t);
      if (style === 'lao') {
        const go = ease(hit - 0.4, hit, t) * (1 - ease(hit + 0.15, dur - 0.05, t));
        b.x = mix(b.x, 585, go) + hold(0.1, 0.35, 0.5, 0.62, t) * 30;
        b.y = mix(b.y, 610, go) - Math.sin(go * 3.14) * 60;
        b.s = mix(b.s, b.s * 1.35, go);
        b.rot = -go * 8;
      } else if (style === 're' || style === 'song') {
        const up = hold(0.1, hit * 0.6, hit - 0.12, hit, t);
        b.y -= up * 34;
        b.sy = 1 + up * 0.06 - hold(hit - 0.02, hit + 0.05, hit + 0.1, hit + 0.4, t) * 0.08;
      }
    } else if (e.kind === 'dich-chuan-bi') {
      b.attack = hold(0.05, hit, hit + 0.15, dur, t);
      b.sx = 1 + b.attack * 0.05;
      b.sy = 1 + b.attack * 0.05;
    } else if (e.kind === 'dich-choang') {
      b.rot = Math.sin(t * 7) * 5;
      b.hurt = 0.5;
    } else if (e.kind === 'doi-giai-doan') {
      const g = hold(0.1, hit, hit + 0.3, dur, t);
      b.attack = g;
      b.sx = b.sy = 1 + g * 0.12;
      b.x += Math.sin(t * 80) * hold(0, 0.3, hit, hit + 0.2, t) * 7;
      b.flash = t >= hit && t < hit + 0.1 ? 1 : 0;
    } else if (e.kind === 'dich-guc') {
      const g = ease(0.1, 0.7, t);
      b.hurt = 1;
      b.rot = g * 12;
      b.y -= g * 26;
      b.flash = ease(0.1, 0.5, t);
      b.alpha = 1 - ease(0.45, 0.85, t);
      b.sx = b.sy = 1 + g * 0.1;
    } else if (e.kind === 'dich-vao') {
      const g = ease(0.05, 0.45, t);
      const jump = Math.max(0, t - 0.4);
      const sq = Math.sin(jump * 17) * 0.12 * Math.exp(-jump * 6);
      b.x += (1 - g) * 420;
      b.y -= Math.sin(g * 3.14) * 80;
      b.alpha = ease(0.02, 0.2, t);
      b.sx = 1 - sq;
      b.sy = 1 + sq;
    }
    return b;
  }

  private drawOwn(x: Ctx, f: DuelFrame, b: Body | null): void {
    if (!b) return;
    const sp = f.shown.fighters[f.shown.active]?.speciesId ?? ''; // đang đổi pet: con cũ tới lúc đổi, rồi con mới
    this.sprites.get(`${sp}/sau/thuong`)?.draw(x, poseOf(sp, 'sau', f.t, b.attack, b.hurt), {
      x: b.x, y: b.y, scale: b.s, sx: b.sx, sy: b.sy, rot: b.rot, alpha: b.alpha, flash: b.flash,
    });
  }

  private drawFoe(x: Ctx, f: DuelFrame, b: Body | null): void {
    const foe = f.shown.foes[f.shown.foeIndex];
    if (!b || !foe) return;
    this.sprites.get(`${foe.speciesId}/truoc/${foe.variant}`)?.draw(x, poseOf(foe.speciesId, 'truoc', f.t, b.attack, b.hurt), {
      x: b.x, y: b.y, scale: b.s, sx: b.sx, sy: b.sy, rot: b.rot, alpha: b.alpha, flash: b.flash,
    });
    const e = f.beat?.main;
    if (e?.kind === 'dich-choang') {
      const top = b.y - 800 * b.s;
      for (let i = 0; i < 4; i++) {
        const a = f.t * 4 + (i * Math.PI) / 2;
        star(x, b.x + Math.cos(a) * 78, top + Math.sin(a) * 18, 18, 8, 5, a, '#ffd84a');
      }
    }
    if (e?.kind === 'dich-guc') {
      for (let i = 0; i < 26; i++) {
        const q = clamp((f.bt - 0.3 - rs(i) * 0.15) / 0.55);
        if (q <= 0 || q >= 1) continue;
        star(x, b.x + (rs(i + 3) - 0.5) * 240, b.y - rs(i + 5) * 330 - q * 150, 22 * (1 - q), 6 * (1 - q), 4, i + q * 3, i % 2 ? '#fff6cf' : '#ffc83d');
      }
    }
  }

  // ---------- chiêu ----------

  private center(b: Body, cy: number): P2 {
    return [b.x, b.y - cy * b.s];
  }
  private lamp(b: Body, facing: Facing): P2 {
    const p = LAMP[facing];
    return [b.x + (p[0] - GROUND[0]) * b.s, b.y + (p[1] - GROUND[1]) * b.s];
  }

  private dimming(f: DuelFrame): number {
    const e = f.beat?.main;
    if (!e || !f.beat) return 0;
    const { hit } = f.beat;
    if (e.kind === 'pet-danh' && e.via === 'ky-nang') return hold(0.1, 0.4, hit - 0.1, hit + 0.2, f.bt) * 0.24;
    if (e.kind === 'dich-danh') return hold(0.1, 0.45, hit - 0.05, hit + 0.25, f.bt) * 0.18;
    if (e.kind === 'doi-giai-doan') return hold(0.05, 0.4, f.beat.dur - 0.5, f.beat.dur, f.bt) * 0.34;
    return 0;
  }

  /** Phần chiêu nằm sau pet ta: đòn của địch bay tới, vệt đòn của ta ở xa. */
  private fxBehindOwn(x: Ctx, f: DuelFrame, own: Body | null, foe: Body | null): void {
    const e = f.beat?.main;
    if (!e || !f.beat || !foe) return;
    const t = f.bt;
    const { hit } = f.beat;
    const fc = this.center(foe, this.foeSpot(f).cy);
    if (e.kind === 'dich-danh' && own) {
      const oc = this.center(own, 420);
      const style = INTENT_STYLE[e.intentId] ?? 'lao';
      const hang = f.scene === 'hang';
      if (style === 'tia') {
        const lp = this.lamp(foe, 'truoc');
        const ch = hold(0.12, hit - 0.2, hit, hit + 0.2, t);
        gather(x, lp[0], lp[1], t, ch, 150, hang ? ['#ff9ac6', '#fff'] : ['#ffd257', '#fff3b0']);
        if (ch > 0.02) {
          const n = Math.floor(t * 24);
          star(x, lp[0], lp[1], 96 * ch, 20 * ch, 8, t * 2, hang ? '#d92a86' : '#ff8a35', n);
          star(x, lp[0], lp[1], 70 * ch, 20 * ch, 8, t * 2 + 0.2, hang ? '#ff9ac6' : '#ffd257', n + 2);
        }
        beam(x, lp, [oc[0] + 60, oc[1] - 10], t, hit, 1, hang ? ['#c22a78', '#ff6aa8', '#fff0f7'] : ['#ff5a35', '#ffb22e', '#fffbe6']);
      } else if (style === 'gio') {
        gather(x, fc[0], fc[1], t, hold(0.1, 0.4, hit - 0.35, hit - 0.2, t), 190, ['#ffe9b8', '#fff']);
        for (let i = 0; i < 3; i++) {
          const q = clamp((t - (hit - 0.42) - i * 0.07) / 0.36);
          if (q <= 0 || q >= 1) continue;
          const p = mixP(fc, [oc[0] + 50, oc[1] + (i - 1) * 60], q);
          const R = mix(60, 150, q);
          slash(x, p[0], p[1], R, Math.PI, 2.3, R * 0.42, '#e6a23c');
          slash(x, p[0] - 4, p[1], R * 0.93, Math.PI, 2.0, R * 0.3, '#ffe9a8');
          slash(x, p[0] - 7, p[1], R * 0.88, Math.PI, 1.6, R * 0.16, '#fff');
        }
      } else if (style === 'bao-tu') {
        const cols = hang ? PINK : (['#ff8a4e', '#ffe08a'] as const);
        gather(x, fc[0], fc[1] - 60, t, hold(0.1, 0.4, hit - 0.5, hit - 0.35, t), 150, [cols[0], cols[1]]);
        for (let i = 0; i < 9; i++) {
          const q = clamp((t - (hit - 0.55) - rs(i) * 0.1) / 0.46);
          if (q <= 0 || q >= 1) continue;
          const p = mixP([fc[0], fc[1] - 60], [oc[0] + (rs(i + 4) - 0.5) * 190, oc[1] + (rs(i + 8) - 0.5) * 150], q);
          const y = p[1] - Math.sin(q * 3.14) * (120 + rs(i + 2) * 90);
          const r = 12 + rs(i + 6) * 12 + q * 10;
          x.fillStyle = INK;
          x.beginPath(); x.arc(p[0], y, r + 3, 0, 7); x.fill();
          x.fillStyle = cols[0];
          x.beginPath(); x.arc(p[0], y, r, 0, 7); x.fill();
          x.fillStyle = cols[1];
          x.beginPath(); x.arc(p[0] - r * 0.25, y - r * 0.3, r * 0.5, 0, 7); x.fill();
        }
      } else if (style === 'song') {
        for (let i = 0; i < 11; i++) {
          const at = hit - 0.5 + i * 0.05;
          const kk = hold(at, at + 0.1, at + 0.32, at + 0.55, t);
          const q = i / 10;
          thorn(x, mix(foe.x - 40, 250, q), mix(foe.y + 16, 668, q), mix(70, 210, q), -20 - 30 * q, kk, THORN_COLS);
          thorn(x, mix(foe.x + 30, 560, q), mix(foe.y + 26, 700, q), mix(60, 180, q), 20, hold(at + 0.03, at + 0.13, at + 0.34, at + 0.56, t), THORN_COLS);
        }
      } else if (style === 're') {
        groundRing(x, own.x + 30, 668, 60 + 170 * ease(0.2, hit - 0.1, t), 8, hang ? '#ff5fa2' : '#ffc83d', hold(0.2, 0.4, hit - 0.1, hit, t) * 0.8);
        for (let i = 0; i < 7; i++) {
          const at = hit - 0.1 + rs(i) * 0.08;
          thorn(x, own.x - 180 + i * 62, 690 + (i % 2) * 14, 300 + rs(i + 3) * 160, (i - 3) * 24, hold(at, at + 0.1, hit + 0.35, hit + 0.62, t), ['#b0647a', '#5e2f4e', '#1c0a1e']);
        }
      }
    }
  }

  private fxFront(x: Ctx, f: DuelFrame, own: Body | null, foe: Body | null): void {
    const e = f.beat?.main;
    if (!e || !f.beat) return;
    const t = f.bt;
    const { hit, dur } = f.beat;
    const spot = this.foeSpot(f);
    const fc: P2 = [spot.x, spot.y - spot.cy * spot.s];
    const oc: P2 = own ? this.center(own, 420) : [400, 470];
    if (e.kind === 'pet-danh') {
      const sp = f.shown.fighters[e.uid]?.speciesId;
      if (e.via === 'ky-nang' && sp === 'bo-den' && own) {
        const lp = this.lamp(own, 'sau');
        const ch = hold(0.12, hit - 0.25, hit, hit + 0.2, t);
        gather(x, lp[0], lp[1], t, ch, 210, ['#ffd257', '#fff3b0']);
        if (ch > 0.02) {
          star(x, lp[0], lp[1], 130 * ch, 26 * ch, 8, t * 2, '#ff8a35', Math.floor(t * 24));
          star(x, lp[0], lp[1], 92 * ch, 26 * ch, 8, t * 2 + 0.2, '#ffd257', Math.floor(t * 24) + 2);
          x.fillStyle = '#fffdf0';
          x.beginPath(); x.arc(lp[0], lp[1], 30 * ch, 0, 7); x.fill();
        }
        beam(x, lp, fc, t, hit, 1.15, ['#ff5a35', '#ffb22e', '#fffbe6']);
      } else if (e.via === 'ky-nang') this.kimXoay(x, t, hit, fc);
      else {
        const q = t - hit + 0.06;
        if (q > 0 && q < 0.3) {
          x.save();
          x.globalAlpha = 1 - ease(0.14, 0.3, q);
          const a = mix(-2.2, 0.9, ease(0, 0.16, q));
          slash(x, fc[0], fc[1], 170, a, 2.4, 58, '#ff5a35');
          slash(x, fc[0], fc[1], 162, a, 2.0, 40, '#ffc83d');
          slash(x, fc[0], fc[1], 156, a, 1.6, 18, '#fff');
          x.restore();
        }
      }
      if (t > hit - 0.02 && t < hit + 0.2) speedLines(x, fc[0], fc[1], 270, '#fff8dc', 0.8 * (1 - ease(hit + 0.06, hit + 0.2, t)));
      burst(x, fc[0], fc[1], t - hit, e.via === 'ky-nang' ? 118 : 84, e.elementCounter ? ['#7a35d8', '#ffd84a'] : WARM);
      if (f.beat.events.some((q) => q.kind === 'vo-giap' || q.kind === 'mat-giap')) this.shards(x, fc, t - hit);
    } else if (e.kind === 'phan-don') {
      burst(x, fc[0], fc[1], t - hit, 80, ['#38b8a0', '#d4fff2']);
      const q = clamp(t / hit);
      if (q < 1) for (let i = 0; i < 6; i++) {
        const p = mixP(oc, fc, clamp(q * 1.2 - i * 0.05));
        star(x, p[0], p[1] + (i - 3) * 12, 26, 8, 2, 2.7, '#8ff0d6');
      }
    } else if (e.kind === 'dich-danh') {
      const cols = f.scene === 'hang' ? PINK : WARM;
      if (t > hit - 0.02 && t < hit + 0.18) speedLines(x, oc[0] + 60, oc[1], 280, '#fff8dc', 0.7 * (1 - ease(hit + 0.05, hit + 0.18, t)));
      burst(x, oc[0] + 60, oc[1] - 10, t - hit, f.guard ? 66 : 104, f.guard ? ['#46b985', '#eaffb0'] : cols);
    } else if (e.kind === 'gai-dam') {
      burst(x, oc[0] + 20, oc[1] + 110, t - hit, 70, PINK);
    } else if (e.kind === 'dich-chuan-bi') {
      this.prepare(x, e.intentId, t, hit, dur, foe ?? null, fc);
    } else if (e.kind === 'doi-giai-doan') {
      gather(x, fc[0], fc[1], t, hold(0.05, 0.4, hit - 0.1, hit, t), 320, ['#ff5fa2', '#ffc0dc']);
      if (t > hit) {
        const q = (t - hit) / 0.7;
        groundRing(x, spot.x, spot.y, 100 + q * 620, 26 * (1 - q), '#ff9ac6', 1 - q);
        speedLines(x, fc[0], fc[1], 260 + q * 200, '#ffc0dc', 0.7 * (1 - clamp(q * 2)));
      }
      burst(x, fc[0], fc[1], t - hit, 150, PINK);
    } else if (e.kind === 'doi-pet') this.swapFx(x, t, hit, own);
    else if (e.kind === 'dich-vao') {
      const q = (t - 0.4) / 0.4;
      if (q > 0 && q < 1) groundRing(x, spot.x, spot.y, 60 + q * 160, 12 * (1 - q), '#fff3c4', 1 - q);
    }
  }

  private kimXoay(x: Ctx, t: number, hit: number, to: P2): void {
    if (t < 0.14 || t >= hit) return;
    const st: P2 = [575, 300];
    const grow = ease(0.14, 0.55, t);
    const f = clamp((t - 0.72) / (hit - 0.72));
    const at = (q: number): P2 => {
      const e = q * q;
      return [mix(st[0], to[0], e), mix(st[1], to[1], e) - Math.sin(e * 3.14) * 26];
    };
    const [X, Y] = at(f);
    const ro = t * 30;
    if (f === 0) gather(x, X, Y, t, 1, 190, ['#ffd257', '#ff8a5c']);
    else {
      x.save();
      for (let i = 9; i > 0; i--) {
        const p = at(Math.max(0, f - i * 0.035));
        x.globalAlpha = 0.7 * (1 - i / 10);
        star(x, p[0], p[1], 64 - i * 4, 20, 3, ro - i * 0.5, i % 2 ? '#ff7a3c' : '#ffc83d');
      }
      x.restore();
    }
    const s = grow * mix(1.05, 1.3, f * f);
    const arcs: ReadonlyArray<readonly [number, number, number, number, string]> = [
      [112, 0, 2.6, 34, '#ff5a35'], [112, 3.14, 2.6, 34, '#ff5a35'], [104, 0.15, 2.2, 22, '#ffc83d'],
      [104, 3.29, 2.2, 22, '#ffc83d'], [98, 0.3, 1.7, 10, '#fff'], [98, 3.44, 1.7, 10, '#fff'],
    ];
    for (const [r, a, sp, w, c] of arcs) slash(x, X, Y, r * s, ro + a, sp, w * s, c);
    spear(x, X, Y, s * 0.86, ro);
  }

  private shards(x: Ctx, at: P2, t: number): void {
    if (t < 0 || t > 0.8) return;
    const k = t / 0.8;
    for (let i = 0; i < 12; i++) {
      const a = rs(i + 60) * 6.283;
      const d = 60 + k * (140 + rs(i) * 180);
      star(x, at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d + k * k * 160, 26 * (1 - k * 0.6), 9, 3, a + k * 9, i % 2 ? '#ff5fa2' : '#c22a78');
    }
  }

  private prepare(x: Ctx, intentId: string, t: number, hit: number, dur: number, foe: Body | null, fc: P2): void {
    const g = hold(0.05, hit, hit + 0.15, dur, t);
    const thorny = intentId.startsWith('gai-');
    if (intentId === 'xoe-tan') {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 6.283 + t * 1.4;
        const r = 60 + ease(0, hit, t) * 170;
        x.save();
        x.globalAlpha = g;
        star(x, fc[0] + Math.cos(a) * r, fc[1] + Math.sin(a) * r * 0.5, 20, 7, 2, a, i % 2 ? LEAF_COLS[1] : LEAF_COLS[0]);
        x.restore();
      }
    } else gather(x, fc[0], fc[1], t, g, 230, thorny ? ['#ff5fa2', '#ffc0dc'] : ['#ffd257', '#fff']);
    if (foe) groundRing(x, foe.x, foe.y, 80 + ease(0, hit, t) * 90, 9, thorny ? '#ff5fa2' : '#ffd257', g * 0.9);
    if (thorny) for (let i = 0; i < 5; i++) {
      const q = clamp((t - 0.25 - i * 0.04) / 0.35);
      if (q <= 0 || q >= 1) continue;
      const p = mixP(fc, [300 + i * 80, 670], q);
      star(x, p[0], p[1] - Math.sin(q * 3.14) * 130, 30, 9, 2, 2.4 + q, i % 2 ? '#ff9ac6' : '#ff5fa2');
    }
  }

  private swapFx(x: Ctx, t: number, hit: number, own: Body | null): void {
    const sw = hold(Math.max(0, hit - 0.12), hit + 0.08, hit + 0.12, hit + 0.32, t);
    const X = own?.x ?? 430;
    if (sw > 0.01) {
      const Y = 450 - Math.sin(ease(hit - 0.1, hit + 0.25, t) * 3.14) * 60;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.283 + t * 5;
        star(x, X + Math.cos(a) * 90 * sw, Y + Math.sin(a) * 60 * sw, 16, 4, 4, a, i % 2 ? '#ff8a5c' : '#ffe27a');
      }
      star(x, X, Y, 120 * sw, 46 * sw, 8, t * 4, '#ff8a3c');
      star(x, X, Y, 92 * sw, 40 * sw, 8, t * 4, '#ffd84a');
      x.fillStyle = '#fff';
      x.beginPath(); x.arc(X, Y, 40 * sw, 0, 7); x.fill();
    }
    const k = (t - hit - 0.15) / 0.7;
    if (k > 0 && k < 1) {
      groundRing(x, X, 684, 150 + k * 300, 20 * (1 - k), '#fff3c4', 1 - k);
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * 6.283;
        star(x, X + Math.cos(a) * (170 + k * 230), 610 + Math.sin(a) * 60 - Math.sin(k * 3.14) * (90 + rs(i) * 150), 24 * (1 - k), 6 * (1 - k), 4, a + t * 3, ['#ff6a4d', '#a6e36f', '#ffd84a'][i % 3]!);
      }
    }
  }

  /** Khiên: vòm sáng trước pet ta. Tán Che vòm lá xanh, Vỏ Xoắn vòm tinh thể, Phòng thủ thường vòm vàng. */
  private guardShield(x: Ctx, f: DuelFrame, own: Body | null): void {
    if (!own) return;
    const e = f.beat?.main;
    const rising = e?.kind === 'pet-phong-thu';
    if (!f.guard && !rising) return;
    const via = rising ? e.via : f.guard;
    const sp = f.shown.fighters[f.shown.active]?.speciesId;
    const k = rising ? ease(0.05, f.beat!.hit, f.bt) : 1;
    const [edge, fill, lit] = via === 'phong-thu' ? ['#ffb02e', '255,200,80', '#fff3c4'] : sp === 'oc-bac-thang' ? ['#38b8a0', '120,240,214', '#e2fff6'] : ['#56b04a', '166,227,111', '#f2ffd0'];
    const X = own.x + 60;
    const Y = own.y - 400 * own.s;
    const R = 236 * k;
    x.save();
    x.globalAlpha = 0.9;
    const g = x.createRadialGradient(X, Y, R * 0.5, X, Y, R);
    g.addColorStop(0, `rgba(${fill},0)`);
    g.addColorStop(0.8, `rgba(${fill},.2)`);
    g.addColorStop(1, `rgba(${fill},.34)`);
    x.fillStyle = g;
    x.beginPath(); x.ellipse(X, Y, R, R, 0, -1.9, 1.5); x.fill();
    x.lineCap = 'round';
    x.strokeStyle = edge;
    x.lineWidth = 13 * k;
    x.beginPath(); x.ellipse(X, Y, R, R, 0, -1.7, 1.25); x.stroke();
    x.strokeStyle = lit;
    x.lineWidth = 5 * k;
    x.beginPath(); x.ellipse(X, Y, R, R, 0, -1.6, 1.15); x.stroke();
    for (let i = 0; i < 7; i++) {
      const a = -1.6 + i * 0.44 + Math.sin(f.t * 1.5) * 0.05;
      const px = X + Math.cos(a) * R;
      const py = Y + Math.sin(a) * R;
      if (via === 'ky-nang' && sp !== 'oc-bac-thang') {
        star(x, px, py, 34 * k, 13 * k, 2, a, '#1f5a3d');
        star(x, px, py, 28 * k, 9 * k, 2, a, i % 2 ? '#7fd06a' : '#a6e36f');
      } else star(x, px, py, 22 * k, 8 * k, 4, a + 0.78, lit);
    }
    x.restore();
  }

  /** Gai bám sân phía ta: hai hàng, trước và sau pet. */
  private spikes(x: Ctx, f: DuelFrame, row: 'sau' | 'truoc'): void {
    if (f.shown.spikes <= 0) return;
    const e = f.beat;
    const grow = e && e.events.some((q) => q.kind === 'gai-dat') ? ease(e.hit, e.hit + 0.25, f.bt) : 1;
    const n = row === 'sau' ? 8 : 6;
    for (let i = 0; i < n; i++) {
      const X = row === 'sau' ? 175 + i * 74 : 500 + i * 46;
      const Y = row === 'sau' ? 636 + (i % 2) * 10 : 706 - (i % 2) * 14;
      thorn(x, X, Y, 46 + rs(i + (row === 'sau' ? 0 : 9)) * 34, (rs(i + 5) - 0.5) * 40, grow, THORN_COLS);
    }
  }

  // ---------- bối cảnh sống ----------

  private shadow(x: Ctx, X: number, s: number, y: number, w: number): void {
    const rw = w * s * 0.5;
    x.save();
    x.translate(X, y);
    x.scale(1, 0.19);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, rw);
    g.addColorStop(0, 'rgba(42,16,56,.72)');
    g.addColorStop(0.6, 'rgba(42,16,56,.5)');
    g.addColorStop(1, 'rgba(42,16,56,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(0, 0, rw, 0, 7); x.fill();
    x.restore();
  }

  /** Thác chảy ngược lên trời. */
  private waterfall(x: Ctx, t: number): void {
    x.save();
    x.beginPath();
    x.rect(628, 62, 96, 270);
    x.clip();
    x.fillStyle = '#fff';
    for (let i = 0; i < 54; i++) {
      x.globalAlpha = 0.25 + rs(i + 3) * 0.55;
      x.fillRect(628 + rs(i) * 96, 330 - ((rs(i + 60) * 340 + t * (120 + rs(i + 9) * 150)) % 360), 1 + rs(i + 4) * 2.6, 24 + rs(i + 5) * 60);
    }
    x.restore();
  }

  private risingRain(x: Ctx, t: number, scene: DuelScene): void {
    x.save();
    x.fillStyle = scene === 'hang' ? '#ffc0dc' : '#fffbe8';
    for (let i = 0; i < 90; i++) {
      const d = 0.5 + rs(i + 11) * 0.9;
      x.globalAlpha = 0.16 + 0.3 * rs(i + 8);
      x.fillRect(rs(i) * W, H - ((rs(i + 30) * H * 1.2 + t * (170 + 150 * d)) % (H * 1.2)), 1.5 * d, 24 * d);
    }
    x.restore();
  }

  /** Nắng xiên và phấn hoa. */
  private light(x: Ctx, t: number, scene: DuelScene): void {
    const rgb = RAY[scene];
    x.save();
    x.globalCompositeOperation = 'screen';
    for (let i = 0; i < 6; i++) {
      const X = 640 + i * 120 + Math.sin(t * 0.3 + i) * 16;
      const w = 44 + rs(i) * 60;
      const g = x.createLinearGradient(X, 0, X - 300, 640);
      g.addColorStop(0, `rgba(${rgb},${0.13 + 0.07 * Math.sin(t * 0.7 + i * 2)})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(X, -10); x.lineTo(X + w, -10); x.lineTo(X - 300 + w * 2.2, 660); x.lineTo(X - 300 - w, 660);
      x.fill();
    }
    x.fillStyle = `rgb(${rgb})`;
    for (let i = 0; i < 34; i++) {
      x.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 1.4 + i));
      x.beginPath();
      x.arc((rs(i) * W + t * (8 + rs(i + 2) * 16)) % W, H - ((rs(i + 5) * H + t * (12 + rs(i + 3) * 22)) % H), 1.4 + rs(i + 6) * 3, 0, 7);
      x.fill();
    }
    x.restore();
  }

  /** Số sát thương và chữ nổi. Vẽ sau cùng nên không bị tối theo cảnh, kể cả khi đòn hạ gục. */
  private floatTexts(x: Ctx, f: DuelFrame): void {
    const spot = this.foeSpot(f);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.lineJoin = 'round';
    for (const n of f.floats) {
      const age = f.t - n.at;
      const life = 1.15;
      if (age < 0 || age > life) continue;
      const k = age / life;
      const tip = n.kind === 'tin';
      const X = n.side === 'dich' ? spot.x + (tip ? 0 : 140) : 545;
      const Y = n.side === 'dich' ? Math.max(tip ? 215 : 150, spot.y - spot.cy * spot.s + (tip ? -130 : -40)) : 330;
      const pop = 1 + 1.1 * (1 - ease(0, 0.14, k));
      x.save();
      x.globalAlpha = 1 - ease(0.8, 1, k);
      x.translate(X, Y - ease(0, 0.5, k) * 44);
      x.rotate(-0.105);
      x.scale(pop, pop);
      x.font = `italic 800 ${tip ? 44 : 78}px "Exo 2", sans-serif`;
      x.lineWidth = tip ? 10 : 13;
      x.strokeStyle = INK;
      x.strokeText(n.text, 0, 0);
      x.fillStyle = tip ? '#ffd84a' : n.kind === 'gai' ? '#ff9ac6' : '#fff';
      x.fillText(n.text, 0, 0);
      x.restore();
    }
  }
}

/** Độ rung camera lúc trúng đòn (px thiết kế). */
function shakePower(e: DuelEvent | null): number {
  switch (e?.kind) {
    case 'pet-danh': return e.via === 'ky-nang' ? 13 : 8;
    case 'dich-danh': return e.reductionPct > 0 ? 6 : 13;
    case 'doi-giai-doan': return 15;
    case 'phan-don':
    case 'gai-dam': return 5;
    default: return 0;
  }
}
