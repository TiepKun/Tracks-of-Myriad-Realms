import { DUNGEON_HANG_RE_GAI, ROOM_HRG_CUA_RE, SPAWN_VAO } from '../core/data/dungeons';
import { GAME_DATA } from '../core/data/game-data';
import { REGIONS } from '../core/data/regions';
import { dungeonRegionView } from '../core/state/dungeon';
import type { PersistentState } from '../core/state/types';
import type { MoveInput } from '../core/world/move';
import { findInteractable } from '../game/interact';
import { RoomWalk } from '../game/room-walk';
import type { RoomFrame } from '../game/room-walk';
import { KeyInput } from '../render/Input';
import { RoomView2D, VIEW_MIN } from '../render/pixel/RoomView2D';
import type { RoomImages, RoomRenderInfo } from '../render/pixel/RoomView2D';
import { parseRoomManifest } from '../render/pixel/room-atlas';

// T-153 bước 1. Trang phòng mẫu pixel 2D (phong-mau.html): phòng 1 Cửa Rễ của Hang Rễ Gai với dữ liệu vùng thật
// (collider, cổng, điểm xuất hiện của HRG_CUA_RE), cửa bắc khóa theo luật hang của core (dungeonRegionView), gợi ý theo
// findInteractable của game chính. Không đụng bản lưu, không vào trận. Renderer 3D của game chính giữ nguyên.
//
// Tham số URL: ?xong=1 phòng đã xong (gai cửa bắc tan) · ?vao=<điểm xuất hiện> · ?x=&z= chỗ đứng (mét) · ?px=&pz= chỗ
// pet · ?nhin=trai · ?pet=0 không pet · ?luoi=1 làm tròn vị trí theo texel · ?va-cham=1 khung va chạm ·
// ?e2e=1 gắn window.__phongMau (đầu dò cho Playwright) · ?dung=1 dừng vòng tự chạy (test tự bước).

const params = new URLSearchParams(window.location.search);
const flag = (k: string): boolean => params.get(k) === '1';
const numParam = (k: string): number | null => {
  const v = params.get(k);
  const n = v === null ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
};

const region = REGIONS[ROOM_HRG_CUA_RE];
if (!region) throw new Error(`Không có vùng ${ROOM_HRG_CUA_RE}`);

const manifest = parseRoomManifest(
  Object.values(import.meta.glob('../assets/pixel/cua-re/manifest.json', { eager: true, import: 'default' }))[0],
);
const urls = import.meta.glob<string>('../assets/pixel/cua-re/*.png', { eager: true, query: '?url', import: 'default' });

/** Tiến trình hang tối thiểu cho luật cửa: chưa vào (cửa bắc khóa) hoặc phòng 1 đã xong (?xong=1). */
const progress: Pick<PersistentState, 'dungeons'> = {
  dungeons: flag('xong')
    ? { [DUNGEON_HANG_RE_GAI]: { clearedRooms: [ROOM_HRG_CUA_RE], activeBrazier: null, litBraziers: [], bossDefeated: false } }
    : {},
};
const lockedGates = dungeonRegionView(region, progress, GAME_DATA).lockedGates;
const flags: readonly string[] = [];

const walk = new RoomWalk(region, params.get('vao') ?? SPAWN_VAO, flags, params.get('pet') !== '0');
const startX = numParam('x');
const startZ = numParam('z');
if (startX !== null && startZ !== null) walk.place(startX, startZ, params.get('nhin') !== 'trai');
else if (params.get('nhin') === 'trai') walk.place(walk.hero.x, walk.hero.z, false);
const petX = numParam('px');
const petZ = numParam('pz');
if (petX !== null && petZ !== null) walk.placePet(petX, petZ, params.get('nhin') !== 'trai');

function loadImages(): Promise<RoomImages> {
  const entries = Object.entries(urls).map(([path, url]) => {
    const file = path.replace(/^.*\//, '');
    return new Promise<[string, HTMLImageElement]>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve([file, img]);
      img.onerror = () => reject(new Error(`Không nạp được ${file}`));
      img.src = url;
    });
  });
  return Promise.all(entries).then((list) => Object.fromEntries(list));
}

const canvas = document.getElementById('man') as HTMLCanvasElement;
const hintEl = document.querySelector('.pm-goi-y') as HTMLElement;
const input = new KeyInput(window);
const renderOpts = {
  wholeTexel: flag('luoi'),
  debug: flag('va-cham') ? { colliders: region.colliders, interactables: region.interactables } : undefined,
};

const frame = (): RoomFrame => ({ hero: walk.hero, pet: walk.pet, lockedGates });

function hint(): string | null {
  const h = walk.hero;
  const found = findInteractable(region!, h, [], undefined, {
    flags, pets: [], followerUid: null, followerVisible: false, dungeons: progress.dungeons,
  });
  return found?.hint ?? null;
}

async function main(): Promise<void> {
  const images = await loadImages();
  const view = new RoomView2D(canvas, manifest, images);
  let info: RoomRenderInfo | null = null;
  let frames = 0;
  const fit = (): void => {
    const dpr = window.devicePixelRatio || 1;
    view.resize(Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr));
  };
  const draw = (): void => {
    info = view.render(frame(), renderOpts);
    frames++;
    const text = hint();
    hintEl.hidden = text === null;
    if (text !== null && hintEl.textContent !== text) hintEl.textContent = text;
  };
  fit();
  window.addEventListener('resize', fit);

  const paused = flag('dung');
  let last = performance.now();
  const tick = (now: number): void => {
    const dt = Math.min(100, Math.max(0, now - last));
    last = now;
    if (!paused) walk.step(input.read(), input.running(), dt);
    draw();
    requestAnimationFrame(tick);
  };
  draw();
  requestAnimationFrame(tick);

  if (flag('e2e')) {
    let small: { canvas: HTMLCanvasElement; view: RoomView2D } | null = null;
    const still: MoveInput = { up: false, down: false, left: false, right: false };
    (window as unknown as { __phongMau: unknown }).__phongMau = {
      state: () => ({ hero: walk.hero, pet: walk.pet, lockedGates: [...lockedGates], hint: hint(), info, frames, view: view.view }),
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
      /** Canvas 480 × 270 (k = 1) của đúng khung hiện tại, vị trí làm tròn theo texel. */
      canvas1x: (): HTMLCanvasElement => {
        if (!small) {
          const c = document.createElement('canvas');
          small = { canvas: c, view: new RoomView2D(c, manifest, images) };
          small.view.resize(VIEW_MIN.w, VIEW_MIN.h);
        }
        small.view.render(frame(), { wholeTexel: true });
        return small.canvas;
      },
      canvas: (): HTMLCanvasElement => canvas,
    };
  }
}

main().catch((err: unknown) => {
  hintEl.hidden = false;
  hintEl.textContent = `Lỗi nạp phòng mẫu: ${err instanceof Error ? err.message : String(err)}`;
  throw err;
});
