import type { Collider, Interactable } from '../../core/world/region';
import type { ActorView, RoomFrame } from '../../game/room-walk';
import { FADE_OPACITY, stepOpacity } from '../fade';
import { coverFraction, FADE_COVER, maskFromRGBA, opaqueCount } from './occlude';
import type { AlphaMask, Placed } from './occlude';
import { cell, frameAt, PixelSprite, pixelView, snap } from './pixel';
import type { Clip, PixelView } from './pixel';
import { cameraAt, toTexel } from './project';
import type { Texel } from './project';
import { ledgeUnder } from './room-atlas';
import type { BrazierArtDef, FlameDef, RoomManifest } from './room-atlas';
import { depthOrder } from './ysort';
import type { DepthItem, DepthShape } from './ysort';

// T-153. Vẽ một phòng pixel 2D lên Canvas 2D: ảnh nền, ánh lửa Đài, bóng, vật và nhân vật theo thứ tự sâu, lớp trước,
// bảng tên. Chỉ đọc `RoomFrame` (tầng game), không sửa trạng thái game. Mỗi texel là k × k điểm ảnh vật lý (k nguyên,
// không làm mịn); vị trí làm tròn theo điểm ảnh vật lý (`snap`), hoặc theo texel khi `wholeTexel` (ảnh chụp khớp đúng
// bản 1x). Thứ tự sâu theo `depthOrder` (ysort.ts). Vật vẽ sau Nhà Chinh Phục (hoặc pet đi theo) mà che từ FADE_COVER
// phần hình trở lên thì mờ xuống FADE_OPACITY trong FADE_SEC như cảnh 3D (occlude.ts). Vật có trạng thái (gai cửa, Đài
// Lửa, Lõi Gai, bậc gờ, kén rễ) chọn hình theo `RoomState` của khung. Renderer chỉ giữ phần hiển thị: độ đục đang mờ dở
// và lúc Đài vừa thắp (để diễn clip `kich` một lần rồi sang `chay`). Đuốc (T-164) cháy lặp theo
// đồng hồ khung: đuốc trên tường vẽ cùng ảnh nền, đuốc gắn trên vật vẽ và mờ cùng vật, đuốc tường nam vẽ sau lớp trước.

/** Ảnh đã nạp, khóa là đường dẫn tệp trong manifest (đã gộp: `cua-re/nen.png`, `chung/nguoi.png`…). */
export type RoomImages = Readonly<Record<string, HTMLImageElement | HTMLCanvasElement>>;

export interface RoomDebug {
  colliders: readonly Collider[];
  interactables: readonly Interactable[];
}

export interface RoomRenderOptions {
  /** Làm tròn camera và mọi vị trí theo texel (ảnh chụp nghiệm thu). */
  wholeTexel?: boolean;
  /** Vẽ đè khung vật cản và bán kính vật tương tác (kiểm va chạm bằng mắt). */
  debug?: RoomDebug;
  /** Thời gian (ms) từ khung trước, cho nhịp mờ dần của vật che. Bỏ trống thì vật che nhảy thẳng tới độ đục đích. */
  dtMs?: number;
  /** Không vẽ hình Nhà Chinh Phục (vẫn tính thứ tự và vật che như có người). Đầu dò e2e đo phần người thấy được. */
  hideHero?: boolean;
  /** false: không vẽ bảng tên phòng (game chính: HUD DOM đã hiện tên vùng ở cùng góc). Mặc định vẽ. */
  namePlate?: boolean;
}

export interface RoomRenderInfo {
  k: number;
  w: number;
  h: number;
  camX: number;
  camY: number;
  /** Thứ tự đã vẽ của các thứ được sắp sâu (id vật, `hero`, `pet`, `gate:<id>`). */
  order: string[];
  /** Vật đang mờ (độ đục < 1) vì che Nhà Chinh Phục, hoặc đang hiện lại dần. */
  faded: Record<string, number>;
  /** Khung hình Nhà Chinh Phục trong khung nhìn (texel; 0, 0 là góc trên trái khung nhìn) và số texel đục của khung đang vẽ. */
  hero: { x: number; y: number; w: number; h: number; opaque: number } | null;
  /** Clip đang diễn của từng Đài Lửa Tinh (id vật `brazier`). */
  braziers: Record<string, BrazierClip>;
  /** Tấm đã dùng cho Nhà Chinh Phục và pet đi theo (null: không có pet, hoặc loài chưa có hình 2D). */
  heroSheet: string;
  petSheet: string | null;
}

export type BrazierClip = 'tat' | 'kich' | 'chay';

/** Phần cảnh luôn thấy đủ: khung 480 × 270 texel của T-161 C (×4 ở 1080p). */
export const VIEW_MIN = { w: 480, h: 270 };
const LETTERBOX = '#0d0719';

interface Drawable extends DepthItem {
  id: string;
  /** Khung hình đang vẽ, đặt theo texel nguyên của cảnh (đo phần che). */
  placed: Placed;
  /** Vật đứng yên được làm mờ khi che người (không áp cho người và pet). */
  fades: boolean;
  draw: () => void;
}

/**
 * Mặt nạ đã tính theo đối tượng ảnh: dựng lại phòng (vào lại, qua cửa) hay phòng khác dùng chung ảnh (`chung/*`) thì
 * không đọc lại điểm ảnh. Khóa yếu: ảnh bị bỏ (ra khỏi hang) thì mặt nạ đi theo.
 */
const maskCache = new WeakMap<HTMLImageElement | HTMLCanvasElement, AlphaMask>();

/** Mặt nạ đục của một ảnh đã nạp. */
function alphaMask(img: HTMLImageElement | HTMLCanvasElement): AlphaMask {
  const cached = maskCache.get(img);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  if (!x) throw new Error('Không tạo được Canvas 2D');
  x.drawImage(img, 0, 0);
  const mask = maskFromRGBA(img.width, img.height, x.getImageData(0, 0, img.width, img.height).data);
  maskCache.set(img, mask);
  return mask;
}

export class RoomView2D {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sprites = new Map<string, PixelSprite>();
  private readonly masks = new Map<string, AlphaMask>();
  /** Độ đục hiện tại của vật đang mờ (id → 0..1). Không có = đục hẳn. */
  private readonly fade = new Map<string, number>();
  private readonly nen: CanvasImageSource & { width: number; height: number };
  private readonly truoc: CanvasImageSource & { width: number; height: number };
  private v: PixelView;
  /** Lúc (timeMs của khung) Đài được thấy vừa thắp; −∞ khi đã thắp sẵn từ lúc dựng cảnh. */
  private readonly litAt = new Map<string, number>();
  private rendered = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly m: RoomManifest,
    images: RoomImages,
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Không tạo được Canvas 2D');
    this.ctx = ctx;
    const need = (file: string): HTMLImageElement | HTMLCanvasElement => {
      const img = images[file];
      if (!img) throw new Error(`Thiếu ảnh ${file} của phòng ${m.id}`);
      return img;
    };
    this.nen = need(m.layers.nen);
    this.truoc = need(m.layers.truoc);
    for (const [name, s] of Object.entries(m.sheets)) {
      const img = need(s.file);
      this.sprites.set(name, new PixelSprite(img, s));
      this.masks.set(name, alphaMask(img));
    }
    this.v = pixelView(canvas.width || 1, canvas.height || 1, this.bounds());
  }

  private bounds(): { minW: number; minH: number; maxW: number; maxH: number } {
    return { minW: VIEW_MIN.w, minH: VIEW_MIN.h, maxW: this.m.proj.w, maxH: this.m.proj.h };
  }

  get view(): PixelView {
    return { ...this.v };
  }

  /** Đặt cỡ canvas theo điểm ảnh vật lý và chọn cỡ texel nguyên lớn nhất vẫn thấy đủ 480 × 270. */
  resize(devW: number, devH: number): void {
    const w = Math.max(1, Math.floor(devW));
    const h = Math.max(1, Math.floor(devH));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    this.v = pixelView(w, h, this.bounds());
  }

  render(f: RoomFrame, opts: RoomRenderOptions = {}): RoomRenderInfo {
    const { ctx, v, m } = this;
    const whole = opts.wholeTexel === true;
    const at = (x: number, z: number, height = 0): Texel => toTexel({ x, z }, m.proj, height);
    const cam = cameraAt(at(f.hero.x, f.hero.z, f.hero.y), v, m.proj, whole);
    // Vị trí trong khung nhìn (texel); `whole` thì làm tròn texel để mọi điểm ảnh khớp lưới của ảnh nền.
    const local = (t: Texel): Texel => (whole ? { x: Math.round(t.x - cam.x), y: Math.round(t.y - cam.y) } : { x: t.x - cam.x, y: t.y - cam.y });

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = LETTERBOX;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(v.ox, v.oy, v.w * v.k, v.h * v.k);
    ctx.clip();

    this.layer(this.nen, cam);

    const sprite = (name: string): PixelSprite | undefined => this.sprites.get(name);
    const lit = new Set(f.litBraziers);
    // Ánh lửa của Đài đã thắp nằm trên sàn: ngay trên ảnh nền, dưới bóng và mọi vật.
    for (const b of m.braziers) {
      const g = b.glow === null || !lit.has(b.id) ? undefined : sprite(b.glow);
      if (!g) continue;
      const q = local(at(b.x, b.z));
      g.draw(ctx, v, 0, q.x, q.y);
    }
    const flames = (layer: FlameDef['layer'], prop?: string): void => {
      for (const fl of m.flames) {
        if (fl.layer !== layer || fl.prop !== prop) continue;
        const s = this.sprites.get(fl.sheet)!;
        const q = local({ x: fl.x, y: fl.y });
        s.draw(ctx, v, frameAt(s.sheet.clips['chay']!, (f.timeMs + fl.phaseMs) / 1000), q.x, q.y);
      }
    };
    flames('nen');
    const bong = sprite('bong');
    const heroSheet = this.heroSheet(f);
    const petSheet = f.pet ? this.petSheet(f) : null;
    const actors: Array<{ id: 'hero' | 'pet'; a: ActorView; sheet: string; shadow: number }> = [{ id: 'hero', a: f.hero, sheet: heroSheet, shadow: 0 }];
    if (f.pet && petSheet !== null) actors.push({ id: 'pet', a: f.pet, sheet: petSheet, shadow: 1 });
    const drawShadow = (a: ActorView, frame: number): void => {
      if (!bong) return;
      const p = local(at(a.x, a.z, a.y));
      bong.draw(ctx, v, frame, p.x, p.y);
    };
    // Bóng nằm trên sàn: vẽ trước mọi vật dựng đứng để vật phía trước che được bóng. Nhân vật đứng trên gờ đá thì bóng
    // nằm trên mặt gờ, vẽ cùng nhân vật (sau khối gờ).
    for (const { a, shadow } of actors) if (a.y <= 0) drawShadow(a, shadow);

    // Khung hình của một tấm ở điểm chân (texel của cảnh), làm tròn texel nguyên: dùng cho khung chồng và mặt nạ che.
    const place = (name: string, frame: number, t: Texel): Placed => {
      const s = this.sprites.get(name)!.sheet;
      const [sx, sy] = cell(s, frame);
      return { mask: this.masks.get(name)!, sx, sy, w: s.w, h: s.h, x: Math.round(t.x - s.ax), y: Math.round(t.y - s.ay) };
    };
    const rectOf = (p: Placed): DepthItem['rect'] => ({ x0: p.x, y0: p.y, x1: p.x + p.w, y1: p.y + p.h });
    const items: Drawable[] = [];
    /** Một vật đứng yên ở điểm chân (x, z) trên sàn (hay trên mặt gờ cao `y`), khung `frame` của tấm `name`. */
    const still = (id: string, name: string, x: number, z: number, sortZ: number, shape: DepthShape, frame = 0, y = 0): void => {
      const s = sprite(name);
      if (!s) return;
      const placed = place(name, frame, at(x, z, y));
      items.push({ id, sortZ, tie: 0, shape, placed, rect: rectOf(placed), fades: true, draw: () => {
        const q = local(at(x, z, y));
        s.draw(ctx, v, frame, q.x, q.y);
        flames('vat', id);
      } });
    };
    /**
     * Vật có trạng thái (Đài Lửa, hình điểm gặp, hình theo cờ): chân nằm trên mặt một gờ đá thì vẽ nâng theo độ cao gờ và
     * so sâu như một điểm đứng trên gờ (luôn sau khối gờ, như nhân vật đứng trên gờ). Hình gắn vào mặt nam của gờ
     * (`face`: bậc, đá vụn) so sâu với nhân vật như khối gờ đó: người đứng trên mặt gờ, sát mép, không bị bậc che chân.
     * Còn lại chỉ theo khóa sâu.
     */
    const thing = (id: string, name: string, x: number, z: number, sortZ: number, frame = 0, face?: string): void => {
      const l = ledgeUnder(m.ledges, x, z);
      const g = face === undefined ? undefined : m.ledges.find((e) => e.ledgeId === face);
      if (l) still(id, name, x, z, sortZ, { kind: 'actor', x, z }, frame, l.h);
      else still(id, name, x, z, sortZ, g ? { kind: 'ledge', box: g.box } : { kind: 'flat' }, frame);
    };
    for (const p of m.props) still(p.id, p.sheet, p.x, p.z, p.sortZ, { kind: 'collider', collider: p.collider });
    for (const l of m.ledges) still(`ledge:${l.ledgeId}`, l.sheet, l.x, l.z, l.sortZ, { kind: 'ledge', box: l.box });
    for (const g of m.gates) {
      if (g.whenLocked === f.lockedGates.includes(g.gateId)) still(`gate:${g.gateId}`, g.sheet, g.x, g.z, g.sortZ, { kind: 'flat' });
    }
    const braziers: Record<string, BrazierClip> = {};
    for (const b of m.braziers) {
      const s = sprite(b.sheet);
      if (!s) continue;
      const [clip, frame] = this.brazierFrame(b, s, lit.has(b.id), f.timeMs);
      braziers[b.id] = clip;
      thing(`brazier:${b.id}`, b.sheet, b.x, b.z, b.sortZ, frame);
    }
    const cleared = new Set(f.clearedEncounters);
    for (const e of m.encounters) {
      if (e.whenCleared === cleared.has(e.anchorId)) thing(`encounter:${e.anchorId}:${e.sheet}`, e.sheet, e.x, e.z, e.sortZ);
    }
    const flags = new Set(f.flags);
    const claimed = new Set(f.claimedClues);
    for (const a of m.flagArt) {
      if (a.whenSet !== flags.has(a.flag) || (a.clue !== undefined && claimed.has(a.clue))) continue;
      thing(`flag:${a.id}`, a.sheet, a.x, a.z, a.sortZ, 0, a.ledge);
    }
    let hero: Drawable | null = null;
    const shown: Drawable[] = [];
    for (const { id, a, sheet, shadow } of actors) {
      const s = sprite(sheet);
      if (!s) continue;
      const frame = actorFrame(s, a);
      const placed = place(sheet, frame, at(a.x, a.z, a.y));
      // Bằng z thì pet vẽ trước người (người là nhân vật chính, không bị pet che).
      const it: Drawable = { id, sortZ: a.z, tie: id === 'hero' ? 2 : 1, shape: { kind: 'actor', x: a.x, z: a.z }, placed, rect: rectOf(placed), fades: false, draw: () => {
        if (a.y > 0) drawShadow(a, shadow);
        if (id === 'hero' && opts.hideHero) return;
        const q = local(at(a.x, a.z, a.y));
        s.draw(ctx, v, frame, q.x, q.y);
      } };
      if (id === 'hero') hero = it;
      shown.push(it);
      items.push(it);
    }
    const order = depthOrder(items);
    const faded = this.updateFade(order, shown, opts.dtMs);
    for (const it of order) {
      const alpha = it.fades ? (this.fade.get(it.id) ?? 1) : 1;
      ctx.globalAlpha = alpha;
      it.draw();
    }
    ctx.globalAlpha = 1;

    this.layer(this.truoc, cam);
    flames('truoc');

    const plate = opts.namePlate === false ? undefined : sprite(m.hud.name.sheet);
    if (plate) plate.draw(ctx, v, 0, m.hud.name.x + plate.sheet.ax, m.hud.name.y + plate.sheet.ay);
    if (opts.debug) this.drawDebug(opts.debug, cam);
    ctx.restore();
    this.rendered = true;
    const heroInfo = hero
      ? { x: Math.round(hero.placed.x - cam.x), y: Math.round(hero.placed.y - cam.y), w: hero.placed.w, h: hero.placed.h, opaque: opaqueCount(hero.placed) }
      : null;
    return { k: v.k, w: v.w, h: v.h, camX: cam.x, camY: cam.y, order: order.map((it) => it.id), faded, hero: heroInfo, braziers, heroSheet, petSheet };
  }

  /** Tấm của Nhà Chinh Phục: theo thân và bộ đang mặc nếu atlas có, không thì `nguoi` (hình chung, chờ T-162). */
  private heroSheet(f: RoomFrame): string {
    const look = f.heroLook;
    if (look) {
      for (const name of [look.outfit === null ? null : `nguoi-${look.body}-${look.outfit}`, `nguoi-${look.body}`]) {
        if (name !== null && this.sprites.has(name)) return name;
      }
    }
    return 'nguoi';
  }

  /**
   * Tấm của pet đi theo: tấm cùng tên loài có dáng đi (`di-phai`); loài chưa có hình 2D thì null (không vẽ). Không ghi
   * loài (trang thử): `cu-la-ban`.
   */
  private petSheet(f: RoomFrame): string | null {
    const name = f.petSpecies ?? 'cu-la-ban';
    const s = this.sprites.get(name);
    return s && name !== 'nguoi' && 'di-phai' in s.sheet.clips ? name : null;
  }

  /**
   * Clip và khung của Đài: chưa thắp thì `tat`. Vừa thắp trong lúc cảnh đang chạy thì diễn `kich` một lần (tính từ khung
   * thấy thắp), rồi `chay` lặp theo đồng hồ khung. Đã thắp sẵn từ khung đầu (vào phòng có Đài đã thắp) thì `chay` ngay.
   */
  private brazierFrame(b: BrazierArtDef, s: PixelSprite, lit: boolean, timeMs: number): [BrazierClip, number] {
    const clips = s.sheet.clips;
    if (!lit) {
      this.litAt.delete(b.id);
      return ['tat', frameAt(clips['tat']!, timeMs / 1000)];
    }
    let since = this.litAt.get(b.id);
    if (since === undefined) {
      since = this.rendered ? timeMs : -Infinity;
      this.litAt.set(b.id, since);
    }
    const kich = clips['kich'];
    const t = timeMs - since;
    if (kich && t >= 0 && t < clipMs(kich)) return ['kich', frameAt(kich, t / 1000)];
    return ['chay', frameAt(clips['chay']!, timeMs / 1000)];
  }

  /**
   * Độ đục đích của từng vật: FADE_OPACITY khi vật vẽ sau người (hoặc pet đi theo) và che từ FADE_COVER phần texel đục
   * của người (hoặc pet) trở lên, ngược lại 1. Cảnh 3D chỉ xét người; ở 2D xét cả pet để pet theo sau không biến mất
   * sau gốc rễ khi người vừa đi qua. Có `dtMs` thì đi dần về đích theo nhịp của cảnh 3D, không có thì nhảy thẳng.
   * Trả các vật đang dưới 1.
   */
  private updateFade(order: readonly Drawable[], actors: readonly Drawable[], dtMs: number | undefined): Record<string, number> {
    const covering = new Set<string>();
    for (const actor of actors) {
      const opaque = opaqueCount(actor.placed);
      for (let i = order.indexOf(actor) + 1; i < order.length; i++) {
        const it = order[i]!;
        if (it.fades && !covering.has(it.id) && coverFraction(actor.placed, it.placed, opaque) >= FADE_COVER) covering.add(it.id);
      }
    }
    const out: Record<string, number> = {};
    for (const it of order) {
      if (!it.fades) continue;
      const target = covering.has(it.id) ? FADE_OPACITY : 1;
      const cur = this.fade.get(it.id) ?? 1;
      const next = dtMs === undefined ? target : stepOpacity(cur, target, dtMs / 1000);
      if (next >= 1) this.fade.delete(it.id);
      else {
        this.fade.set(it.id, next);
        out[it.id] = next;
      }
    }
    return out;
  }

  /** Vẽ một lớp ảnh nền lớn: chỉ phần nằm trong khung nhìn, dời theo camera đã làm tròn. */
  private layer(img: CanvasImageSource & { width: number; height: number }, cam: Texel): void {
    const { ctx, v } = this;
    const sx = Math.max(0, Math.floor(cam.x));
    const sy = Math.max(0, Math.floor(cam.y));
    const sw = Math.min(img.width - sx, v.w + 1);
    const sh = Math.min(img.height - sy, v.h + 1);
    if (sw <= 0 || sh <= 0) return;
    ctx.drawImage(img, sx, sy, sw, sh, v.ox + snap(sx - cam.x, v.k), v.oy + snap(sy - cam.y, v.k), sw * v.k, sh * v.k);
  }

  private drawDebug(d: RoomDebug, cam: Texel): void {
    const { ctx, v, m } = this;
    const px = (t: Texel): [number, number] => [v.ox + snap(t.x - cam.x, v.k), v.oy + snap(t.y - cam.y, v.k)];
    ctx.lineWidth = Math.max(1, Math.floor(v.k / 2));
    ctx.strokeStyle = '#ffe454';
    for (const c of d.colliders) {
      ctx.beginPath();
      if (c.kind === 'circle') {
        const [x, y] = px(toTexel(c, m.proj));
        ctx.ellipse(x, y, c.r * m.proj.ppmX * v.k, c.r * m.proj.ppmZ * v.k, 0, 0, Math.PI * 2);
      } else {
        const [x0, y0] = px(toTexel({ x: c.x - c.w / 2, z: c.z - c.d / 2 }, m.proj));
        const [x1, y1] = px(toTexel({ x: c.x + c.w / 2, z: c.z + c.d / 2 }, m.proj));
        ctx.rect(x0, y0, x1 - x0, y1 - y0);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = '#80e9bc';
    for (const i of d.interactables) {
      const [x, y] = px(toTexel(i, m.proj));
      ctx.beginPath();
      ctx.ellipse(x, y, i.radius * m.proj.ppmX * v.k, i.radius * m.proj.ppmZ * v.k, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/** Khung của nhân vật theo dáng và hướng (`<dáng>-<phai|trai>`), nhịp từ clip trong manifest. */
export function actorClipName(a: Pick<ActorView, 'moving' | 'running' | 'faceRight'>, clips: Readonly<Record<string, unknown>>): string {
  const side = a.faceRight ? 'phai' : 'trai';
  const gait = !a.moving ? 'dung' : a.running && `chay-${side}` in clips ? 'chay' : 'di';
  return `${gait}-${side}`;
}

/** Tổng thời lượng một lượt clip (ms). */
function clipMs(c: Clip): number {
  return typeof c.ms === 'number' ? c.ms * c.frames.length : c.ms.reduce((t, ms) => t + ms, 0);
}

function actorFrame(s: PixelSprite, a: ActorView): number {
  const clip = s.sheet.clips[actorClipName(a, s.sheet.clips)];
  return clip ? frameAt(clip, a.animMs / 1000) : 0;
}
