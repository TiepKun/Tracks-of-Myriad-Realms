import { atlasCatalog } from './room-atlas';
import type { AtlasEntry, RoomManifest } from './room-atlas';
import type { RoomImages } from './RoomView2D';

// T-153. Danh mục atlas pixel 2D của các phòng (src/assets/pixel/<thư mục>/manifest.json) và atlas nhân vật dùng chung
// (src/assets/pixel/chung/). Manifest nhỏ nên đọc sẵn khi nạp module; ảnh PNG chỉ nạp khi vào hang (nạp asset theo
// vùng). Thêm phòng mới = thêm thư mục atlas, không sửa code. T-162 thay hình bằng cách thay PNG và manifest. Manifest
// sai không làm game dừng: phòng đó bỏ khỏi danh mục (vẽ bằng cảnh 3D), lỗi ghi ra console (`atlasCatalog`).

const ACTOR_DIR = 'chung';

const manifests = import.meta.glob('../../assets/pixel/*/manifest.json', { eager: true, import: 'default' });
const pngUrls = import.meta.glob<string>('../../assets/pixel/*/*.png', { eager: true, query: '?url', import: 'default' });

/** Thư mục atlas trong src/assets/pixel/ (ví dụ `cua-re`) từ khóa của glob. */
const dirOf = (path: string): string => path.split('/').at(-2) ?? '';
/** Đường dẫn tệp tương đối với src/assets/pixel/ (`cua-re/nen.png`): khóa ảnh của manifest đã gộp. */
const relOf = (path: string): string => path.split('/').slice(-2).join('/');

const urls: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(pngUrls).map(([path, url]) => [relOf(path), url]));

const catalog = atlasCatalog(Object.entries(manifests).map(([path, raw]) => [dirOf(path), raw] as const), ACTOR_DIR);
for (const e of catalog.errors) console.error(`T-153: bỏ atlas pixel ${e}. Phòng đó vẽ bằng cảnh 3D.`);

/** Các phòng có atlas pixel: id vùng (= id phòng) và thư mục atlas. */
export function pixelRooms(): Array<{ regionId: string; dir: string }> {
  return catalog.rooms.map((r) => ({ regionId: r.regionId, dir: r.dir }));
}

/** Atlas đã gộp nhân vật của vùng `key` (id vùng như `hrg-2-loi-gai`, hoặc tên thư mục như `loi-gai`), hoặc null. */
export function pixelRoomAtlas(key: string): AtlasEntry | null {
  return catalog.rooms.find((r) => r.regionId === key || r.dir === key) ?? null;
}

/** Atlas bị bỏ khi nạp module (manifest sai): `<thư mục>: <lỗi>`. */
export function pixelAtlasErrors(): readonly string[] {
  return catalog.errors;
}

/** Mọi tệp ảnh mà manifest (đã gộp) cần. */
export function atlasFiles(m: RoomManifest): string[] {
  return [...new Set([m.layers.nen, m.layers.truoc, ...Object.values(m.sheets).map((s) => s.file)])];
}

/** Ảnh đang nạp hoặc đã nạp theo khóa tệp (`chung/nguoi.png`): các phòng dùng chung một ảnh cho tệp chung. */
export type ImageCache = Map<string, Promise<HTMLImageElement>>;

let started = 0;
/** Số ảnh đã bắt đầu nạp từ lúc dựng trang (đầu dò e2e: ảnh chung không nạp lại cho mỗi phòng). */
export const imageLoadsStarted = (): number => started;

function loadImage(file: string, roomId: string): Promise<HTMLImageElement> {
  const url = urls[file];
  if (url === undefined) return Promise.reject(new Error(`Thiếu ảnh ${file} của phòng ${roomId}`));
  started++;
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Không nạp được ${file}`));
    img.src = url;
  });
}

/**
 * Nạp mọi ảnh của manifest (đã gộp). Tệp đã có trong `cache` (nạp cho phòng khác) thì dùng lại. Thiếu tệp hay ảnh hỏng
 * thì báo tên tệp, và tệp lỗi bỏ khỏi `cache` để lần sau thử lại.
 */
export function loadRoomImages(m: RoomManifest, cache: ImageCache = new Map()): Promise<RoomImages> {
  const entries = atlasFiles(m).map((file) => {
    let p = cache.get(file);
    if (!p) {
      const q = loadImage(file, m.id);
      cache.set(file, q);
      q.catch(() => {
        if (cache.get(file) === q) cache.delete(file);
      });
      p = q;
    }
    return p.then((img): [string, HTMLImageElement] => [file, img]);
  });
  return Promise.all(entries).then((list) => Object.fromEntries(list));
}
