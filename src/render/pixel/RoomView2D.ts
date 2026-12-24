import type { Collider, Interactable } from '../../core/world/region';
import type { ActorView, RoomFrame } from '../../game/room-walk';
import { frameAt, PixelSprite, pixelView, snap } from './pixel';
import type { PixelView } from './pixel';
import { cameraAt, toTexel } from './project';
import type { Texel } from './project';
import type { RoomManifest } from './room-atlas';
import { ySort } from './ysort';

// T-153. Vẽ một phòng pixel 2D lên Canvas 2D: ảnh nền, bóng, vật và nhân vật theo Y-sort, lớp trước, bảng tên.
// Chỉ đọc `RoomFrame` (tầng game), không sửa trạng thái. Mỗi texel là k × k điểm ảnh vật lý (k nguyên, không làm mịn);
// vị trí làm tròn theo điểm ảnh vật lý (`snap`), hoặc theo texel khi `wholeTexel` (ảnh chụp khớp đúng bản 1x).

/** Ảnh đã nạp, khóa là tên tệp trong manifest (`nen.png`, `nguoi.png`…). */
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
}

export interface RoomRenderInfo {
  k: number;
  w: number;
  h: number;
  camX: number;
  camY: number;
  /** Thứ tự đã vẽ của các thứ được Y-sort (id vật, `hero`, `pet`, `gate:<id>`). */
  order: string[];
}

/** Phần cảnh luôn thấy đủ: khung 480 × 270 texel của T-161 C (×4 ở 1080p). */
export const VIEW_MIN = { w: 480, h: 270 };
const LETTERBOX = '#0d0719';

interface Drawable {
  id: string;
  sortZ: number;
  tie: number;
  draw: () => void;
}

export class RoomView2D {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sprites = new Map<string, PixelSprite>();
  private readonly nen: CanvasImageSource & { width: number; height: number };
  private readonly truoc: CanvasImageSource & { width: number; height: number };
  private v: PixelView;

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
    for (const [name, s] of Object.entries(m.sheets)) this.sprites.set(name, new PixelSprite(need(s.file), s));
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
    const cam = cameraAt(at(f.hero.x, f.hero.z), v, m.proj, whole);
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
    const bong = sprite('bong');
    const actors: Array<{ id: 'hero' | 'pet'; a: ActorView; sheet: string; shadow: number }> = [{ id: 'hero', a: f.hero, sheet: 'nguoi', shadow: 0 }];
    if (f.pet) actors.push({ id: 'pet', a: f.pet, sheet: 'cu-la-ban', shadow: 1 });
    // Bóng nằm trên sàn: vẽ trước mọi vật dựng đứng để vật phía trước che được bóng.
    for (const { a, shadow } of actors) {
      if (!bong) break;
      const p = local(at(a.x, a.z));
      bong.draw(ctx, v, shadow, p.x, p.y);
    }

    const items: Drawable[] = [];
    for (const p of m.props) {
      const s = sprite(p.sheet);
      if (!s) continue;
      items.push({ id: p.id, sortZ: p.sortZ, tie: 0, draw: () => {
        const q = local(at(p.x, p.z));
        s.draw(ctx, v, 0, q.x, q.y);
      } });
    }
    for (const g of m.gates) {
      const s = sprite(g.sheet);
      if (!s || g.whenLocked !== f.lockedGates.includes(g.gateId)) continue;
      items.push({ id: `gate:${g.gateId}`, sortZ: g.z, tie: 0, draw: () => {
        const q = local(at(g.x, g.z));
        s.draw(ctx, v, 0, q.x, q.y);
      } });
    }
    actors.forEach(({ id, a, sheet }) => {
      const s = sprite(sheet);
      if (!s) return;
      // Bằng z thì pet vẽ trước người (người là nhân vật chính, không bị pet che).
      items.push({ id, sortZ: a.z, tie: id === 'hero' ? 2 : 1, draw: () => {
        const q = local(at(a.x, a.z));
        s.draw(ctx, v, actorFrame(s, a), q.x, q.y);
      } });
    });
    const order = ySort(items);
    for (const it of order) it.draw();

    this.layer(this.truoc, cam);

    const plate = sprite(m.hud.name.sheet);
    if (plate) plate.draw(ctx, v, 0, m.hud.name.x + plate.sheet.ax, m.hud.name.y + plate.sheet.ay);
    if (opts.debug) this.drawDebug(opts.debug, cam);
    ctx.restore();
    return { k: v.k, w: v.w, h: v.h, camX: cam.x, camY: cam.y, order: order.map((it) => it.id) };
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

function actorFrame(s: PixelSprite, a: ActorView): number {
  const clip = s.sheet.clips[actorClipName(a, s.sheet.clips)];
  return clip ? frameAt(clip, a.animMs / 1000) : 0;
}
