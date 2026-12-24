import { parseActorManifest, parseRoomManifest, withActors } from './room-atlas';
import type { RoomManifest } from './room-atlas';
import type { RoomImages } from './RoomView2D';

// T-153. Danh mục atlas pixel 2D của các phòng (src/assets/pixel/<thư mục>/manifest.json) và atlas nhân vật dùng chung
// (src/assets/pixel/chung/). Manifest nhỏ nên đọc sẵn khi nạp module; ảnh PNG chỉ nạp khi vào phòng (nạp asset theo
// vùng). Thêm phòng mới = thêm thư mục atlas, không sửa code. T-162 thay hình bằng cách thay PNG và manifest.

const ACTOR_DIR = 'chung';

const manifests = import.meta.glob('../../assets/pixel/*/manifest.json', { eager: true, import: 'default' });
const pngUrls = import.meta.glob<string>('../../assets/pixel/*/*.png', { eager: true, query: '?url', import: 'default' });

/** Thư mục atlas trong src/assets/pixel/ (ví dụ `cua-re`) từ khóa của glob. */
const dirOf = (path: string): string => path.split('/').at(-2) ?? '';
/** Đường dẫn tệp tương đối với src/assets/pixel/ (`cua-re/nen.png`): khóa ảnh của manifest đã gộp. */
const relOf = (path: string): string => path.split('/').slice(-2).join('/');

const urls: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(pngUrls).map(([path, url]) => [relOf(path), url]));

interface Entry {
  dir: string;
  manifest: RoomManifest;
}

const actorRaw = Object.entries(manifests).find(([path]) => dirOf(path) === ACTOR_DIR)?.[1];
const actors = actorRaw === undefined ? null : parseActorManifest(actorRaw);

const rooms: readonly Entry[] = Object.entries(manifests)
  .filter(([path]) => dirOf(path) !== ACTOR_DIR)
  .map(([path, raw]) => ({ dir: dirOf(path), manifest: parseRoomManifest(raw) }));

/** Các phòng có atlas pixel: id vùng (= id phòng) và thư mục atlas. */
export function pixelRooms(): Array<{ regionId: string; dir: string }> {
  return rooms.map((r) => ({ regionId: r.manifest.id, dir: r.dir }));
}

/** Atlas đã gộp nhân vật của vùng `key` (id vùng như `hrg-2-loi-gai`, hoặc tên thư mục như `loi-gai`), hoặc null. */
export function pixelRoomAtlas(key: string): { regionId: string; dir: string; manifest: RoomManifest } | null {
  const e = rooms.find((r) => r.manifest.id === key || r.dir === key);
  if (!e) return null;
  if (!actors) throw new Error(`Thiếu atlas nhân vật src/assets/pixel/${ACTOR_DIR}/manifest.json`);
  return { regionId: e.manifest.id, dir: e.dir, manifest: withActors(e.manifest, actors, { room: e.dir, actors: ACTOR_DIR }) };
}

/** Mọi tệp ảnh mà manifest (đã gộp) cần. */
export function atlasFiles(m: RoomManifest): string[] {
  return [...new Set([m.layers.nen, m.layers.truoc, ...Object.values(m.sheets).map((s) => s.file)])];
}

/** Nạp mọi ảnh của manifest (đã gộp). Thiếu tệp hay ảnh hỏng thì báo tên tệp. */
export function loadRoomImages(m: RoomManifest): Promise<RoomImages> {
  const entries = atlasFiles(m).map((file) => {
    const url = urls[file];
    if (url === undefined) return Promise.reject(new Error(`Thiếu ảnh ${file} của phòng ${m.id}`));
    return new Promise<[string, HTMLImageElement]>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve([file, img]);
      img.onerror = () => reject(new Error(`Không nạp được ${file}`));
      img.src = url;
    });
  });
  return Promise.all(entries).then((list) => Object.fromEntries(list));
}
