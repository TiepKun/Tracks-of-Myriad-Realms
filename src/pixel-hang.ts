import type { PersistentState } from './core/state/types';
import type { MoveInput, Vec2 } from './core/world/move';
import type { RegionDef } from './core/world/region';
import { isCaveRoom, PIXEL_ROOM_YAW, PixelRoomFrames, pixelRoomsDisabled } from './game/pixel-room-mode';
import type { RoomFrame } from './game/room-walk';
import type { RoomState } from './game/room-state';
import type { Renderer } from './render/Renderer';
import { RoomView2D } from './render/pixel/RoomView2D';
import type { RoomImages, RoomRenderInfo } from './render/pixel/RoomView2D';
import { imageLoadsStarted, loadRoomImages, pixelAtlasErrors, pixelRoomAtlas, pixelRooms } from './render/pixel/room-assets';
import type { ImageCache } from './render/pixel/room-assets';
import type { RoomManifest } from './render/pixel/room-atlas';
import type { PixelView } from './render/pixel/pixel';

// T-153. Bộ điều khiển cảnh pixel 2D của Hang Rễ Gai trong game chính (tầng main: nối render và game, như main.ts).
// Vào một phòng hang có atlas: hiện canvas 2D phủ đúng chỗ canvas WebGL (dưới #ui nên HUD, toast, menu vẫn ở trên),
// Renderer thôi vẽ WebGL (`drawing = false`) nhưng vòng requestAnimationFrame vẫn chạy các tick của main.ts, nên luật đi
// lại, pet đi theo, gợi ý E, lệnh, chuyển phòng, trận, bản lưu chạy nguyên như cũ. Mỗi tick (sau tick của main) dựng
// `RoomFrame` từ kết quả của main (PixelRoomFrames) và vẽ bằng RoomView2D. Trận ba ô dựng sân 3D trên vùng hiện tại,
// nên khi sân trận mở thì tạm trả lại cảnh 3D, đóng sân thì về 2D. Ra khỏi hang (vùng không có atlas): ẩn canvas 2D,
// WebGL vẽ lại. Tại một thời điểm chỉ một renderer vẽ. `?hang3d=1` tắt hẳn cảnh 2D (so sánh, hoặc khi 2D lỗi).
// Cảnh 2D lỗi ở bất kỳ bước nào (manifest sai, thiếu ảnh, ảnh hỏng, lỗi dựng hay vẽ) thì phòng đó vẽ lại bằng 3D, ghi
// lỗi ra console, game chạy tiếp. Đầu dò e2e: `window.__dcvgHang()` (chỉ khi `?e2e=1`).

/** Những gì main.ts cấp (chỉ đọc, gọi mỗi tick). */
export interface PixelHangSource {
  /** Chỗ đứng của Nhà Chinh Phục và độ cao đang hiển thị (biến `pos`, `heroY` của main). */
  hero(): Vec2;
  heroY(): number;
  /** Phím di chuyển theo màn hình và Shift. */
  keys(): MoveInput;
  running(): boolean;
  /** Người chơi đang tự đi lại được (không màn nào chặn, không trong trận). */
  exploring(): boolean;
  /** Sân trận 3D đang mở (trận ba ô vẽ trên cảnh 3D của vùng). */
  battleStage(): boolean;
  /** Pet đi theo đang hiện, hoặc null. */
  follower(): { x: number; z: number; y: number; speciesId: string } | null;
  persistent(): PersistentState | null;
}

/** Ảnh chụp đầu dò `window.__dcvgHang()`. */
export interface PixelHangProbe {
  /** Vùng hiện tại là phòng 2D (kể cả khi đang nạp ảnh hoặc sân trận 3D đang mở). */
  active: boolean;
  regionId: string | null;
  /** Canvas 2D đang hiện (false khi ngoài hang, hoặc sân trận 3D đang mở). */
  shown: boolean;
  /** Ảnh atlas đã nạp, RoomView2D đã dựng. */
  ready: boolean;
  /** Yaw áp cho phím trong phòng 2D (0); null khi phím theo yaw camera 3D. */
  inputYaw: number | null;
  /** Số khung 2D đã vẽ, số khung WebGL đã vẽ (từ lúc dựng trang) và WebGL có đang vẽ không. */
  frames: number;
  glFrames: number;
  glDrawing: boolean;
  view: PixelView | null;
  canvas: { w: number; h: number; cssW: number; cssH: number };
  room: Pick<RoomState, 'lockedGates' | 'clearedEncounters' | 'litBraziers'> | null;
  info: Pick<RoomRenderInfo, 'order' | 'faded' | 'braziers' | 'hero' | 'heroSheet' | 'petSheet'> | null;
  /** Lỗi của cảnh 2D ở lần vào phòng gần nhất (phòng đó vẽ lại bằng 3D). */
  error: string | null;
  /** Atlas bị bỏ khi nạp vì manifest sai (`<thư mục>: <lỗi>`). */
  atlasErrors: string[];
  /** Ảnh đang giữ (theo tệp, các phòng dùng chung tệp chung) và số ảnh đã bắt đầu nạp từ lúc dựng trang. */
  images: { cached: number; started: number };
}

interface Room {
  def: RegionDef;
  dir: string;
  manifest: RoomManifest;
  frames: PixelRoomFrames;
  view: RoomView2D | null;
  last: RoomFrame | null;
  info: RoomRenderInfo | null;
}

const LETTERBOX = '#0d0719';

export class PixelHang {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly disabled: boolean;
  private room: Room | null = null;
  /** Ảnh đã nạp theo thư mục atlas; đang nạp thì ở `loading`. Ra khỏi hang thì bỏ (nạp theo vùng). */
  private readonly images = new Map<string, RoomImages>();
  private readonly loading = new Map<string, Promise<RoomImages>>();
  /** Ảnh theo tệp: tệp chung (`chung/*`) chỉ nạp một lần cho cả hang. Ra khỏi hang thì bỏ cùng `images`. */
  private readonly files: ImageCache = new Map();
  /** Tăng mỗi lần bỏ ảnh: lượt nạp của lần ở hang trước không ghi vào bộ nhớ đệm nữa. */
  private gen = 0;
  private shown = false;
  private frames = 0;
  private error: string | null = null;
  private dev = { w: 0, h: 0 };

  constructor(
    private readonly renderer: Renderer,
    gameCanvas: HTMLCanvasElement,
    private readonly src: PixelHangSource,
    search: string,
  ) {
    this.disabled = pixelRoomsDisabled(search);
    const c = document.createElement('canvas');
    c.className = 'dc-hang2d';
    c.setAttribute('aria-hidden', 'true');
    Object.assign(c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', display: 'none', imageRendering: 'pixelated' });
    gameCanvas.after(c); // ngay sau canvas WebGL, trước #ui: phủ đúng chỗ cảnh, dưới HUD
    this.canvas = c;
    const ctx = c.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Không tạo được Canvas 2D');
    this.ctx = ctx;
    this.observeSize();
    renderer.onTick((dt) => this.tick(dt));
    if (new URLSearchParams(search).get('e2e') === '1') {
      // configurable: dựng lại PixelHang (HMR khi chạy dev với ?e2e=1) thì ghi đè được, không ném TypeError.
      Object.defineProperty(window, '__dcvgHang', { value: () => this.probe(), writable: false, configurable: true, enumerable: false });
    }
  }

  /** Đang ở phòng 2D. */
  get active(): boolean {
    return this.room !== null;
  }

  /** Canvas 2D đang hiện (WebGL không vẽ): main.ts bỏ phần chỉ để vẽ 3D như dò vật che. */
  get shown2d(): boolean {
    return this.shown;
  }

  /** Yaw cho `screenToWorldDir`: 0 trong phòng 2D (camera không xoay), ngoài hang là yaw camera 3D. */
  inputYaw(cameraYaw: number): number {
    return this.room ? PIXEL_ROOM_YAW : cameraYaw;
  }

  /**
   * main.ts gọi cuối `loadRegion` (chỗ đứng `pos` đã đặt ở điểm xuất hiện). Phòng hang có atlas: dựng cảnh 2D (ảnh đã
   * nạp thì vẽ ngay khung đầu, chưa thì nền tối tới khi nạp xong); vùng khác: trả lại cảnh 3D.
   */
  enter(def: RegionDef, facing: number): void {
    try {
      this.enterRoom(def, facing);
    } catch (err) {
      this.fail(def.id, err);
    }
  }

  private enterRoom(def: RegionDef, facing: number): void {
    const atlas = this.disabled || !isCaveRoom(def.id) ? null : pixelRoomAtlas(def.id);
    if (!atlas) {
      this.room = null;
      this.show(false);
      this.release();
      return;
    }
    const room: Room = { def, dir: atlas.dir, manifest: atlas.manifest, frames: new PixelRoomFrames(def, this.src.hero(), this.src.heroY(), facing), view: null, last: null, info: null };
    this.room = room;
    this.error = null;
    this.show(true);
    const ready = this.images.get(room.dir);
    if (ready) this.build(room, ready);
    else {
      this.clear();
      // catch sau then: bắt cả lỗi nạp ảnh lẫn lỗi dựng RoomView2D hay vẽ khung đầu.
      this.load(room.dir, room.manifest)
        .then((imgs) => {
          if (this.room === room) this.build(room, imgs);
        })
        .catch((err: unknown) => {
          if (this.room === room) this.fail(def.id, err);
        });
    }
    this.preloadAll();
  }

  /** Cảnh 2D của phòng lỗi: phòng này vẽ lại bằng 3D tới lần vào sau (thử lại), luật không đổi. */
  private fail(regionId: string, err: unknown): void {
    this.error = `${regionId}: ${err instanceof Error ? err.message : String(err)}`;
    console.error(`T-153: cảnh 2D của ${regionId} lỗi, dùng cảnh 3D.`, err);
    this.room = null;
    this.show(false);
  }

  private load(dir: string, manifest: RoomManifest): Promise<RoomImages> {
    let p = this.loading.get(dir);
    if (!p) {
      const gen = this.gen;
      p = loadRoomImages(manifest, this.files).then((imgs) => {
        if (gen === this.gen) this.images.set(dir, imgs);
        return imgs;
      });
      this.loading.set(dir, p);
      p.catch(() => {
        if (gen === this.gen) this.loading.delete(dir); // lần vào sau thử nạp lại
      });
    }
    return p;
  }

  /** Ra khỏi hang: bỏ ảnh atlas đã nạp (asset theo vùng, giải phóng khi hết chủ). Vào lại thì nạp lại (bộ nhớ đệm HTTP). */
  private release(): void {
    if (this.images.size === 0 && this.loading.size === 0 && this.files.size === 0) return;
    this.gen++;
    this.images.clear();
    this.loading.clear();
    this.files.clear();
  }

  /** Nạp nền các phòng còn lại của hang (nạp asset theo vùng: chỉ khi đã vào hang), để qua cửa không phải chờ. */
  private preloadAll(): void {
    for (const r of pixelRooms()) {
      if (this.images.has(r.dir) || this.loading.has(r.dir)) continue;
      const atlas = pixelRoomAtlas(r.dir);
      if (atlas) this.load(r.dir, atlas.manifest).catch(() => undefined);
    }
  }

  private build(room: Room, imgs: RoomImages): void {
    room.view = new RoomView2D(this.canvas, room.manifest, imgs);
    this.fit();
    if (this.room !== room) return; // fit() gặp lỗi vẽ: phòng đã về 3D
    this.draw(room, room.frames.next(this.input(), 0), undefined);
  }

  private input(): Parameters<PixelRoomFrames['next']>[0] {
    const s = this.src;
    return { hero: s.hero(), heroY: s.heroY(), keys: s.exploring() ? s.keys() : null, running: s.running(), pet: s.follower(), persistent: s.persistent() };
  }

  private tick(dt: number): void {
    const room = this.room;
    if (!room) return;
    try {
      const stage = this.src.battleStage();
      this.show(!stage);
      const frame = room.frames.next(this.input(), dt * 1000);
      if (stage || !room.view) return;
      this.draw(room, frame, dt * 1000);
    } catch (err) {
      this.fail(room.def.id, err);
    }
  }

  private draw(room: Room, frame: RoomFrame, dtMs: number | undefined): void {
    if (!room.view) return;
    room.last = frame;
    // Tên phòng đã có ở HUD DOM (cùng góc trên trái), nên không vẽ bảng tên pixel của atlas.
    room.info = room.view.render(frame, dtMs === undefined ? { namePlate: false } : { namePlate: false, dtMs });
    this.frames++;
  }

  /** Hiện canvas 2D và dừng vẽ WebGL, hoặc ngược lại. */
  private show(on: boolean): void {
    this.renderer.drawing = !on;
    if (this.shown === on) return;
    this.shown = on;
    this.canvas.style.display = on ? 'block' : 'none';
    this.canvas.classList.toggle('is-on', on); // ui.css: HUD kiểu pixel khi đang ở phòng hang
    if (on) this.fitRounded();
  }

  private clear(): void {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.fillStyle = LETTERBOX;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /** Cỡ canvas theo điểm ảnh vật lý; vẽ lại ngay khung cuối (đổi cỡ canvas xóa ảnh). */
  private fitTo(devW: number, devH: number): void {
    if (devW <= 0 || devH <= 0) return;
    this.dev = { w: Math.floor(devW), h: Math.floor(devH) };
    this.fit();
  }

  private fit(): void {
    const room = this.room;
    if (!room?.view) {
      if (this.dev.w > 0 && (this.canvas.width !== this.dev.w || this.canvas.height !== this.dev.h)) {
        this.canvas.width = this.dev.w;
        this.canvas.height = this.dev.h;
      }
      if (this.shown) this.clear();
      return;
    }
    if (this.dev.w <= 0) return;
    try {
      room.view.resize(this.dev.w, this.dev.h);
      if (room.last) this.draw(room, room.last, undefined);
    } catch (err) {
      this.fail(room.def.id, err);
    }
  }

  private fitRounded(): void {
    const dpr = window.devicePixelRatio || 1;
    this.fitTo(Math.round(this.canvas.clientWidth * dpr), Math.round(this.canvas.clientHeight * dpr));
  }

  /**
   * Như trang phòng mẫu: cỡ canvas lấy đúng số điểm ảnh vật lý (devicePixelContentBoxSize) để texel đều ở DPR lẻ;
   * trình duyệt chưa có thì làm tròn clientWidth × dpr.
   */
  private observeSize(): void {
    if (typeof ResizeObserver !== 'function') {
      window.addEventListener('resize', () => {
        if (this.shown) this.fitRounded();
      });
      return;
    }
    const ro = new ResizeObserver((entries) => {
      if (!this.shown) return;
      const dev = entries[0]?.devicePixelContentBoxSize?.[0];
      if (dev) this.fitTo(dev.inlineSize, dev.blockSize);
      else this.fitRounded();
    });
    try {
      ro.observe(this.canvas, { box: 'device-pixel-content-box' });
    } catch {
      ro.observe(this.canvas);
    }
  }

  private probe(): PixelHangProbe {
    const room = this.room;
    const last = room?.last ?? null;
    const info = room?.info ?? null;
    return {
      active: room !== null,
      regionId: room?.def.id ?? null,
      shown: this.shown,
      ready: room?.view != null,
      inputYaw: room ? PIXEL_ROOM_YAW : null,
      frames: this.frames,
      glFrames: this.renderer.drawn,
      glDrawing: this.renderer.drawing,
      view: room?.view?.view ?? null,
      canvas: { w: this.canvas.width, h: this.canvas.height, cssW: this.canvas.clientWidth, cssH: this.canvas.clientHeight },
      room: last ? { lockedGates: [...last.lockedGates], clearedEncounters: [...last.clearedEncounters], litBraziers: [...last.litBraziers] } : null,
      info: info
        ? { order: [...info.order], faded: { ...info.faded }, braziers: { ...info.braziers }, hero: info.hero ? { ...info.hero } : null, heroSheet: info.heroSheet, petSheet: info.petSheet }
        : null,
      error: this.error,
      atlasErrors: [...pixelAtlasErrors()],
      images: { cached: this.files.size, started: imageLoadsStarted() },
    };
  }
}
