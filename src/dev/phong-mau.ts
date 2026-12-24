import { DUNGEONS, SPAWN_VAO } from '../core/data/dungeons';
import { REGIONS } from '../core/data/regions';
import { roomOf } from '../core/state/dungeon';
import type { DungeonProgress, PersistentState } from '../core/state/types';
import type { MoveInput } from '../core/world/move';
import type { RegionDef } from '../core/world/region';
import { findInteractable } from '../game/interact';
import { RoomWalk } from '../game/room-walk';
import type { RoomFrame } from '../game/room-walk';
import { roomStateOf } from '../game/room-state';
import type { RoomState } from '../game/room-state';
import { KeyInput } from '../render/Input';
import { RoomView2D, VIEW_MIN } from '../render/pixel/RoomView2D';
import type { RoomRenderInfo, RoomRenderOptions } from '../render/pixel/RoomView2D';
import { loadRoomImages, pixelRoomAtlas, pixelRooms } from '../render/pixel/room-assets';

// T-153. Trang phòng mẫu pixel 2D (phong-mau.html): một phòng của Hang Rễ Gai với dữ liệu vùng thật (collider, cổng,
// điểm xuất hiện, gờ đá), trạng thái phòng theo luật hang của core (`roomStateOf`: gai cửa, trận đã thắng, Đài đã thắp,
// cờ), gợi ý theo findInteractable của game chính. Không đụng bản lưu, không vào trận. Renderer 3D giữ nguyên.
//
// Tham số URL: ?phong=<thư mục atlas hoặc id phòng> (mặc định cua-re; loi-gai, hanh-lang-gai, them-re, long-re) ·
// ?xong=1 phòng đã xong (gai cửa tan, Lõi Gai vỡ; phòng boss: thắng boss, Nhạn được cứu) · ?dai=1 Đài đã thắp ·
// ?bac=1 bậc gờ đá đã dựng · ?vao=<điểm xuất hiện> · ?x=&z= chỗ đứng (mét) · ?px=&pz= chỗ pet · ?nhin=trai ·
// ?pet=0 không pet · ?luoi=1 làm tròn vị trí theo texel · ?va-cham=1 khung va chạm · ?e2e=1 gắn window.__phongMau
// (đầu dò cho Playwright) · ?dung=1 dừng vòng tự chạy (test tự bước). Phím E cạnh Đài chưa thắp: thắp (giả lập lệnh).

const params = new URLSearchParams(window.location.search);
const flag = (k: string): boolean => params.get(k) === '1';
const numParam = (k: string): number | null => {
  const v = params.get(k);
  const n = v === null ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
};

const key = params.get('phong') ?? 'cua-re';
const atlas = pixelRoomAtlas(key);
if (!atlas) throw new Error(`Không có atlas phòng "${key}" (có: ${pixelRooms().map((r) => r.dir).join(', ')})`);
const manifest = atlas.manifest;
const found = REGIONS[atlas.regionId];
if (!found) throw new Error(`Không có vùng ${atlas.regionId}`);
const region: RegionDef = found;
document.title = `Phòng mẫu pixel 2D · ${region.name}`;

/**
 * Trạng thái bền tối thiểu cho luật phòng: các phòng trước đã xong (đã đi qua để tới đây), phòng này xong khi ?xong=1
 * (phòng boss thì thắng boss và cứu Nhạn như móc sau boss), Đài thắp khi ?dai=1, bậc gờ đá khi ?bac=1.
 */
function startProgress(): Pick<PersistentState, 'dungeons' | 'flags'> {
  const ref = roomOf(region.id, DUNGEONS);
  const flags: string[] = flag('bac') ? (region.ledges ?? []).map((l) => l.flag) : [];
  if (!ref) return { dungeons: {}, flags };
  const done = flag('xong');
  const boss = ref.room.id === ref.dungeon.bossRoomId;
  const prog: DungeonProgress = {
    clearedRooms: ref.dungeon.rooms.slice(0, ref.index + (done ? 1 : 0)).map((r) => r.id),
    activeBrazier: null,
    litBraziers: flag('dai') && ref.room.brazier ? [ref.room.id] : [],
    bossDefeated: done && boss,
  };
  if (done && boss && ref.dungeon.rescue) flags.push(ref.dungeon.rescue.flag);
  return { dungeons: { [ref.dungeon.id]: prog }, flags };
}
const persistent = startProgress();
let roomState: RoomState = roomStateOf(region, persistent);

const walk = new RoomWalk(region, params.get('vao') ?? SPAWN_VAO, persistent.flags, params.get('pet') !== '0');
const startX = numParam('x');
const startZ = numParam('z');
if (startX !== null && startZ !== null) walk.place(startX, startZ, params.get('nhin') !== 'trai');
else if (params.get('nhin') === 'trai') walk.place(walk.hero.x, walk.hero.z, false);
const petX = numParam('px');
const petZ = numParam('pz');
if (petX !== null && petZ !== null) walk.placePet(petX, petZ, params.get('nhin') !== 'trai');

const canvas = document.getElementById('man') as HTMLCanvasElement;
const hintEl = document.querySelector('.pm-goi-y') as HTMLElement;
const input = new KeyInput(window);
const renderOpts: RoomRenderOptions = {
  wholeTexel: flag('luoi'),
  debug: flag('va-cham') ? { colliders: region.colliders, interactables: region.interactables } : undefined,
};

const frame = (): RoomFrame => ({ hero: walk.hero, pet: walk.pet, timeMs: walk.clockMs, ...roomState });

function nearest(): ReturnType<typeof findInteractable> {
  return findInteractable(region, walk.hero, [], undefined, {
    flags: persistent.flags, pets: [], followerUid: null, followerVisible: false, dungeons: persistent.dungeons,
  });
}
const hint = (): string | null => nearest()?.hint ?? null;

/** Giả lập lệnh UseBrazier lần đầu (thắp Đài cạnh người). Trả true khi vừa thắp. */
function lightBrazier(): boolean {
  const found = nearest();
  const ref = roomOf(region.id, DUNGEONS);
  if (found?.interactable.kind !== 'brazier' || !ref) return false;
  const prog = persistent.dungeons[ref.dungeon.id];
  if (!prog || prog.litBraziers.includes(ref.room.id)) return false;
  persistent.dungeons = { ...persistent.dungeons, [ref.dungeon.id]: { ...prog, litBraziers: [...prog.litBraziers, ref.room.id] } };
  roomState = roomStateOf(region, persistent);
  return true;
}

async function main(): Promise<void> {
  const images = await loadRoomImages(manifest);
  const view = new RoomView2D(canvas, manifest, images);
  let info: RoomRenderInfo | null = null;
  let frames = 0;
  /** Vẽ một khung. `dtMs` cho nhịp mờ dần của vật che; bỏ trống (test tự bước) thì vật che nhảy thẳng tới độ đục đích. */
  const draw = (dtMs?: number): void => {
    info = view.render(frame(), dtMs === undefined ? renderOpts : { ...renderOpts, dtMs });
    frames++;
    const text = hint();
    hintEl.hidden = text === null;
    if (text !== null && hintEl.textContent !== text) hintEl.textContent = text;
  };
  const fitTo = (devW: number, devH: number): void => {
    view.resize(devW, devH);
    draw();
  };
  const fitRounded = (): void => {
    const dpr = window.devicePixelRatio || 1;
    fitTo(Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr));
  };
  fitRounded();
  // Cỡ canvas lấy đúng số điểm ảnh vật lý của khung (devicePixelContentBoxSize). Ở DPR lẻ (1,25; 1,5) làm tròn
  // clientWidth × dpr có thể lệch 1 điểm ảnh, trình duyệt lấy mẫu lại và texel không còn đều. Trình duyệt chưa có
  // (Safari) thì dùng cách làm tròn.
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver((entries) => {
      const dev = entries[0]?.devicePixelContentBoxSize?.[0];
      if (dev) fitTo(dev.inlineSize, dev.blockSize);
      else fitRounded();
    });
    try {
      ro.observe(canvas, { box: 'device-pixel-content-box' });
    } catch {
      ro.observe(canvas);
    }
  } else {
    window.addEventListener('resize', fitRounded);
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyE' && !e.repeat) lightBrazier();
  });

  const paused = flag('dung');
  let last = performance.now();
  const tick = (now: number): void => {
    const dt = Math.min(100, Math.max(0, now - last));
    last = now;
    if (!paused) walk.step(input.read(), input.running(), dt);
    draw(dt);
    requestAnimationFrame(tick);
  };
  draw();
  requestAnimationFrame(tick);

  if (flag('e2e')) {
    let small: { canvas: HTMLCanvasElement; view: RoomView2D } | null = null;
    const smallView = (): { canvas: HTMLCanvasElement; view: RoomView2D } => {
      if (!small) {
        const c = document.createElement('canvas');
        small = { canvas: c, view: new RoomView2D(c, manifest, images) };
        small.view.resize(VIEW_MIN.w, VIEW_MIN.h);
      }
      return small;
    };
    let last1x: RoomRenderInfo | null = null;
    /** Vẽ bản 480 × 270 (k = 1) của đúng khung hiện tại, vị trí làm tròn theo texel. */
    const render1x = (extra: RoomRenderOptions = {}): RoomRenderInfo => {
      last1x = smallView().view.render(frame(), { wholeTexel: true, ...extra });
      return last1x;
    };
    const still: MoveInput = { up: false, down: false, left: false, right: false };
    (window as unknown as { __phongMau: unknown }).__phongMau = {
      state: () => ({
        room: region.id, hero: walk.hero, pet: walk.pet, lockedGates: [...roomState.lockedGates], roomState, hint: hint(), info,
        frames, view: view.view, timeMs: walk.clockMs,
      }),
      /** Bước mô phỏng `ms` với phím giữ cố định (16 ms một bước), rồi vẽ. Chỉ nên dùng khi ?dung=1. */
      step: (keys: Partial<MoveInput>, running: boolean, ms: number): void => {
        for (let t = 0; t < ms; t += 16) walk.step({ ...still, ...keys }, running, Math.min(16, ms - t));
        draw();
      },
      place: (x: number, z: number, faceRight?: boolean): void => {
        walk.place(x, z, faceRight);
        draw();
      },
      placePet: (x: number, z: number): void => {
        walk.placePet(x, z);
        draw();
      },
      /** Canvas 480 × 270 (k = 1) của đúng khung hiện tại. `dtMs` cho nhịp mờ dần (khung GIF), bỏ trống thì nhảy thẳng. */
      canvas1x: (dtMs?: number): HTMLCanvasElement => {
        render1x(dtMs === undefined ? {} : { dtMs });
        return smallView().canvas;
      },
      /**
       * Phần Nhà Chinh Phục thấy được trên bản 1x: số texel trong khung người đổi màu khi có người so với khi ẩn người
       * (cùng thứ tự vẽ, cùng vật che), so với số texel đục của khung người đang vẽ.
       */
      heroVisibility: (): { opaque: number; visible: number; order: string[]; faded: Record<string, number> } => {
        const { canvas: c } = smallView();
        const x = c.getContext('2d')!;
        const shown = render1x();
        const r = shown.hero!;
        const a = x.getImageData(r.x, r.y, r.w, r.h).data;
        render1x({ hideHero: true });
        const b = x.getImageData(r.x, r.y, r.w, r.h).data;
        let visible = 0;
        for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) visible++;
        render1x();
        return { opaque: r.opaque, visible, order: shown.order, faded: shown.faded };
      },
      /** Kết quả lần vẽ bản 1x gần nhất (thứ tự vẽ, vật đang mờ). */
      info1x: (): RoomRenderInfo | null => last1x,
      canvas: (): HTMLCanvasElement => canvas,
    };
  }
}

main().catch((err: unknown) => {
  hintEl.hidden = false;
  hintEl.textContent = `Lỗi nạp phòng mẫu: ${err instanceof Error ? err.message : String(err)}`;
  throw err;
});
