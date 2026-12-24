import type { Collider } from '../../core/world/region';
import type { Clip, Sheet } from './pixel';
import type { RoomProjection } from './project';

// T-153. Mô tả atlas của một phòng pixel 2D (src/assets/pixel/<phòng>/manifest.json) và của nhân vật dùng chung
// (src/assets/pixel/chung/manifest.json), do scripts/pixel/xuat-phong-mau.py sinh. Mỗi tấm theo `Sheet` của pixel.ts:
// khung đều nhau, điểm chân `ax`, `ay`. Vật có vật cản ghi lại collider mà nó vẽ cho (test so với dữ liệu vùng thật).
// Vật có trạng thái (gai cửa, Đài Lửa, Lõi Gai, bậc gờ, kén rễ) ghi điều kiện hiện theo trạng thái phòng của tầng game
// (`RoomState`), nên T-162 thay hình chỉ bằng PNG + manifest. Kiểm hình dạng khi nạp để JSON hỏng báo lỗi rõ.

export type SheetDef = Sheet & { file: string };

export interface PropDef {
  id: string;
  sheet: string;
  /** Điểm chân (mét). */
  x: number;
  z: number;
  /** Khóa Y-sort (mét). */
  sortZ: number;
  /** Vật cản của vùng mà hình này vẽ cho. */
  collider: Collider;
}

export interface GateArtDef {
  gateId: string;
  sheet: string;
  x: number;
  z: number;
  /** Khóa sâu (mét). Gai nằm trong ô cửa ở vách bắc: khóa 0, nhân vật (chân luôn nam hơn bán kính) luôn ở trước. */
  sortZ: number;
  /** true: chỉ vẽ khi cổng còn khóa (gai chặn cửa phòng chưa xong). */
  whenLocked: boolean;
}

/** Gờ đá (T-128) vẽ thành một khối: mọi vật cản có `ledgeId` này. Nhân vật đứng trên mặt gờ luôn vẽ trước khối. */
export interface LedgeArtDef {
  ledgeId: string;
  sheet: string;
  x: number;
  z: number;
  sortZ: number;
  /** Mặt gờ (mét), chép từ `Ledge` của vùng: dùng cho thứ tự sâu. */
  box: { x: number; z: number; w: number; d: number };
  h: number;
}

/** Đài Lửa Tinh (vật `brazier`). Tấm có clip `tat` (chưa thắp), `chay` (đang cháy, lặp), `kich` (vừa thắp, không lặp). */
export interface BrazierArtDef {
  id: string;
  sheet: string;
  /** Ánh lửa hắt lên sàn khi đã thắp (tấm vẽ ngay trên ảnh nền, dưới bóng), hoặc null. */
  glow: string | null;
  x: number;
  z: number;
  sortZ: number;
}

/** Hình ở điểm gặp (vật `encounter`): `whenCleared` false = chỉ khi trận chưa thắng (Lõi Gai), true = sau khi thắng. */
export interface EncounterArtDef {
  anchorId: string;
  sheet: string;
  x: number;
  z: number;
  sortZ: number;
  whenCleared: boolean;
}

/**
 * Hình hiện theo cờ: `whenSet` true = khi có cờ (bậc gờ đã dựng), false = khi chưa có (Nhạn còn bị rễ trói).
 * Chân (x, z) nằm trong mặt một gờ đá (Hạt Mưa trên gờ) thì renderer vẽ nâng theo độ cao gờ (`ledgeUnder`), tấm vẽ
 * như đặt trên sàn. Áp dụng cho cả Đài Lửa và hình điểm gặp.
 */
export interface FlagArtDef {
  id: string;
  sheet: string;
  x: number;
  z: number;
  sortZ: number;
  flag: string;
  whenSet: boolean;
  /**
   * Hình gắn vào mặt nam của gờ đá `ledge` (bậc gờ, đá vụn chân gờ; chân ngoài mặt gờ): so sâu với nhân vật như chính
   * khối gờ, nên người đứng trên mặt gờ, sát mép nam, không bị hình che chân. Không có: theo khóa `sortZ`.
   */
  ledge?: string;
  /** Hình của manh mối `clue` (id vật `clue` của vùng, như Hạt Mưa trên gờ): ẩn khi phần thưởng của manh mối đã nhận. */
  clue?: string;
}

/**
 * Ngọn lửa cháy lặp của đuốc và chậu lửa (T-164), clip `chay`. Vị trí theo texel của phòng (không theo mét) vì đuốc là
 * chi tiết gắn trên ảnh đã vẽ. `nen`: đuốc trên tường, vẽ ngay sau ảnh nền; `vat`: gắn trên vật `prop`, vẽ và mờ cùng
 * vật đó; `truoc`: trên tường nam, vẽ sau lớp trước.
 */
export interface FlameDef {
  sheet: string;
  x: number;
  y: number;
  layer: 'nen' | 'vat' | 'truoc';
  prop?: string;
  /** Lệch nhịp để các đuốc không cháy đều tăm tắp. */
  phaseMs: number;
}

/** Gờ đá có mặt gờ chứa điểm (x, z) (biên tính là trong), hoặc undefined. */
export function ledgeUnder(ledges: readonly LedgeArtDef[], x: number, z: number): LedgeArtDef | undefined {
  return ledges.find((l) => Math.abs(x - l.box.x) <= l.box.w / 2 && Math.abs(z - l.box.z) <= l.box.d / 2);
}

export interface RoomManifest {
  id: string;
  proj: RoomProjection;
  /** `nen`: sàn, vách bắc, vách hai bên, cửa (vẽ trước mọi thứ). `truoc`: lối nam ở mép nam (vẽ sau nhân vật). */
  layers: { nen: string; truoc: string };
  sheets: Record<string, SheetDef>;
  props: PropDef[];
  gates: GateArtDef[];
  ledges: LedgeArtDef[];
  braziers: BrazierArtDef[];
  encounters: EncounterArtDef[];
  flagArt: FlagArtDef[];
  flames: FlameDef[];
  hud: { name: { sheet: string; x: number; y: number; text: string } };
  /** Nguồn từng tệp: nét Codex dùng nguyên, ghép tạm từ hàm của Codex (chờ vẽ lại), hay cảnh vật Claude vẽ (T-164). */
  sources: Record<string, Source>;
}

const SOURCES = ['codex', 'ghep-tam', 'claude'] as const;
export type Source = (typeof SOURCES)[number];

/** Nhân vật dùng chung mọi phòng: `nguoi` (Nhà Chinh Phục), `bong` (bóng tiếp xúc), pet đi theo (`cu-la-ban`). */
export interface ActorManifest {
  id: string;
  sheets: Record<string, SheetDef>;
  sources: Record<string, Source>;
}

/** Tấm bắt buộc của atlas nhân vật. */
export const ACTOR_SHEETS = ['nguoi', 'bong', 'cu-la-ban'] as const;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (o: Obj, k: string, where: string): number => {
  const v = o[k];
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${where}.${k} phải là số`);
  return v;
};
const str = (o: Obj, k: string, where: string): string => {
  const v = o[k];
  if (typeof v !== 'string' || v === '') throw new Error(`${where}.${k} phải là chuỗi`);
  return v;
};
const obj = (o: Obj, k: string, where: string): Obj => {
  const v = o[k];
  if (!isObj(v)) throw new Error(`${where}.${k} phải là object`);
  return v;
};
const arr = (o: Obj, k: string, where: string): unknown[] => {
  const v = o[k];
  if (!Array.isArray(v)) throw new Error(`${where}.${k} phải là mảng`);
  return v;
};

function parseClip(raw: unknown, where: string): Clip {
  if (!isObj(raw)) throw new Error(`${where} phải là object`);
  const frames = arr(raw, 'frames', where);
  if (frames.length === 0 || !frames.every((f) => Number.isInteger(f) && (f as number) >= 0)) throw new Error(`${where}.frames phải là chỉ số khung`);
  const ms = raw.ms;
  const msOk = typeof ms === 'number' ? ms > 0 : Array.isArray(ms) && ms.length === frames.length && ms.every((m) => typeof m === 'number' && m > 0);
  if (!msOk) throw new Error(`${where}.ms phải là số dương hoặc mảng cùng độ dài frames`);
  if (typeof raw.loop !== 'boolean') throw new Error(`${where}.loop phải là boolean`);
  return { frames: frames as number[], ms: ms as Clip['ms'], loop: raw.loop };
}

function parseCollider(raw: unknown, where: string): Collider {
  if (!isObj(raw)) throw new Error(`${where} phải là object`);
  if (raw.kind === 'box') return { kind: 'box', x: num(raw, 'x', where), z: num(raw, 'z', where), w: num(raw, 'w', where), d: num(raw, 'd', where) };
  if (raw.kind === 'circle') return { kind: 'circle', x: num(raw, 'x', where), z: num(raw, 'z', where), r: num(raw, 'r', where) };
  throw new Error(`${where}.kind phải là box hoặc circle`);
}

function parseSheets(raw: Obj, where: string): Record<string, SheetDef> {
  const sheets: Record<string, SheetDef> = {};
  for (const [name, s] of Object.entries(obj(raw, 'sheets', where))) {
    const at = `sheets.${name}`;
    if (!isObj(s)) throw new Error(`${at} phải là object`);
    const clips: Record<string, Clip> = {};
    for (const [c, clip] of Object.entries(obj(s, 'clips', at))) clips[c] = parseClip(clip, `${at}.clips.${c}`);
    const sheet: SheetDef = {
      file: str(s, 'file', at), w: num(s, 'w', at), h: num(s, 'h', at), ax: num(s, 'ax', at), ay: num(s, 'ay', at),
      cols: num(s, 'cols', at), clips,
    };
    if (!(sheet.w > 0 && sheet.h > 0 && sheet.cols >= 1)) throw new Error(`${at}: cỡ khung phải dương`);
    sheets[name] = sheet;
  }
  return sheets;
}

function parseSources(raw: Obj): Record<string, Source> {
  const sources: Record<string, Source> = {};
  for (const [k, v] of Object.entries(obj(raw, 'sources', 'manifest'))) {
    const source = SOURCES.find((s) => s === v);
    if (!source) throw new Error(`sources.${k} phải là một trong ${SOURCES.join(', ')}`);
    sources[k] = source;
  }
  return sources;
}

const bool = (o: Obj, k: string, where: string): boolean => {
  if (typeof o[k] !== 'boolean') throw new Error(`${where}.${k} phải là boolean`);
  return o[k] as boolean;
};

/** Mảng tùy chọn (manifest cũ thiếu trường thì coi là rỗng), mỗi phần tử là object. */
function items<T>(raw: Obj, k: string, read: (v: Obj, where: string) => T): T[] {
  if (raw[k] === undefined) return [];
  return arr(raw, k, 'manifest').map((v, i) => {
    const where = `${k}[${i}]`;
    if (!isObj(v)) throw new Error(`${where} phải là object`);
    return read(v, where);
  });
}

/** Đọc và kiểm manifest phòng (JSON đã parse). Ném lỗi kèm đường dẫn trường khi sai. */
export function parseRoomManifest(raw: unknown): RoomManifest {
  if (!isObj(raw)) throw new Error('manifest phải là object');
  const p = obj(raw, 'proj', 'manifest');
  const proj: RoomProjection = {
    ppmX: num(p, 'ppmX', 'proj'), ppmZ: num(p, 'ppmZ', 'proj'), ppmY: num(p, 'ppmY', 'proj'),
    left: num(p, 'left', 'proj'), top: num(p, 'top', 'proj'), w: num(p, 'w', 'proj'), h: num(p, 'h', 'proj'),
  };
  const sheets = parseSheets(raw, 'manifest');
  const sheetRef = (o: Obj, where: string): string => {
    const s = str(o, 'sheet', where);
    if (!(s in sheets)) throw new Error(`${where}.sheet "${s}" không có trong sheets`);
    return s;
  };
  const at = (v: Obj, where: string): { sheet: string; x: number; z: number; sortZ: number } => ({
    sheet: sheetRef(v, where), x: num(v, 'x', where), z: num(v, 'z', where), sortZ: num(v, 'sortZ', where),
  });
  const props = arr(raw, 'props', 'manifest').map((v, i): PropDef => {
    const where = `props[${i}]`;
    if (!isObj(v)) throw new Error(`${where} phải là object`);
    return { id: str(v, 'id', where), ...at(v, where), collider: parseCollider(v.collider, `${where}.collider`) };
  });
  const gates = arr(raw, 'gates', 'manifest').map((v, i): GateArtDef => {
    const where = `gates[${i}]`;
    if (!isObj(v)) throw new Error(`${where} phải là object`);
    return { gateId: str(v, 'gateId', where), ...at(v, where), whenLocked: bool(v, 'whenLocked', where) };
  });
  const ledges = items(raw, 'ledges', (v, where): LedgeArtDef => {
    const bx = obj(v, 'box', where);
    return {
      ledgeId: str(v, 'ledgeId', where), ...at(v, where),
      box: { x: num(bx, 'x', `${where}.box`), z: num(bx, 'z', `${where}.box`), w: num(bx, 'w', `${where}.box`), d: num(bx, 'd', `${where}.box`) },
      h: num(v, 'h', where),
    };
  });
  const braziers = items(raw, 'braziers', (v, where): BrazierArtDef => {
    const base = at(v, where);
    for (const clip of ['tat', 'chay']) {
      if (!(clip in sheets[base.sheet]!.clips)) throw new Error(`${where}.sheet "${base.sheet}" thiếu clip ${clip}`);
    }
    let glow: string | null = null;
    if (v.glow !== null) {
      glow = str(v, 'glow', where);
      if (!(glow in sheets)) throw new Error(`${where}.glow "${glow}" không có trong sheets`);
    }
    return { id: str(v, 'id', where), ...base, glow };
  });
  const encounters = items(raw, 'encounters', (v, where): EncounterArtDef => ({
    anchorId: str(v, 'anchorId', where), ...at(v, where), whenCleared: bool(v, 'whenCleared', where),
  }));
  const flagArt = items(raw, 'flagArt', (v, where): FlagArtDef => {
    const a: FlagArtDef = { id: str(v, 'id', where), ...at(v, where), flag: str(v, 'flag', where), whenSet: bool(v, 'whenSet', where) };
    if (v.ledge !== undefined) {
      a.ledge = str(v, 'ledge', where);
      if (!ledges.some((l) => l.ledgeId === a.ledge)) throw new Error(`${where}.ledge "${a.ledge}" không có trong ledges`);
    }
    if (v.clue !== undefined) a.clue = str(v, 'clue', where);
    return a;
  });
  const flames = items(raw, 'flames', (v, where): FlameDef => {
    const sheet = sheetRef(v, where);
    if (!('chay' in sheets[sheet]!.clips)) throw new Error(`${where}.sheet "${sheet}" thiếu clip chay`);
    const layer = str(v, 'layer', where);
    if (layer !== 'nen' && layer !== 'vat' && layer !== 'truoc') throw new Error(`${where}.layer phải là nen, vat hoặc truoc`);
    const flame: FlameDef = { sheet, x: num(v, 'x', where), y: num(v, 'y', where), layer, phaseMs: num(v, 'phaseMs', where) };
    if (layer === 'vat') {
      const prop = str(v, 'prop', where);
      if (!props.some((p) => p.id === prop)) throw new Error(`${where}.prop "${prop}" không có trong props`);
      flame.prop = prop;
    }
    return flame;
  });
  const layers = obj(raw, 'layers', 'manifest');
  const name = obj(obj(raw, 'hud', 'manifest'), 'name', 'hud');
  return {
    id: str(raw, 'id', 'manifest'),
    proj,
    layers: { nen: str(layers, 'nen', 'layers'), truoc: str(layers, 'truoc', 'layers') },
    sheets,
    props,
    gates,
    ledges,
    braziers,
    encounters,
    flagArt,
    flames,
    hud: { name: { sheet: sheetRef(name, 'hud.name'), x: num(name, 'x', 'hud.name'), y: num(name, 'y', 'hud.name'), text: str(name, 'text', 'hud.name') } },
    sources: parseSources(raw),
  };
}

/** Đọc và kiểm atlas nhân vật dùng chung. */
export function parseActorManifest(raw: unknown): ActorManifest {
  if (!isObj(raw)) throw new Error('manifest phải là object');
  const sheets = parseSheets(raw, 'manifest');
  for (const name of ACTOR_SHEETS) if (!(name in sheets)) throw new Error(`sheets.${name} bắt buộc trong atlas nhân vật`);
  return { id: str(raw, 'id', 'manifest'), sheets, sources: parseSources(raw) };
}

/** Một phòng có atlas: id vùng (= id phòng), thư mục atlas và manifest đã gộp atlas nhân vật. */
export interface AtlasEntry {
  regionId: string;
  dir: string;
  manifest: RoomManifest;
}

export interface AtlasCatalog {
  rooms: AtlasEntry[];
  /** Atlas bị bỏ: `<thư mục>: <lỗi>`. */
  errors: string[];
}

/**
 * Danh mục atlas từ các manifest đã parse JSON (thư mục → nội dung). Không ném lỗi: manifest phòng sai (hay trùng phòng
 * với thư mục khác) thì chỉ bỏ phòng đó, phòng ấy vẽ bằng cảnh 3D; atlas nhân vật thiếu hay sai thì không phòng nào có
 * cảnh 2D. Một tệp hỏng khi T-162 thay asset không được làm game dừng khởi động.
 */
export function atlasCatalog(raw: ReadonlyArray<readonly [string, unknown]>, actorDir: string): AtlasCatalog {
  const errors: string[] = [];
  const message = (e: unknown): string => (e instanceof Error ? e.message : String(e));
  const actorRaw = raw.find(([dir]) => dir === actorDir);
  let actors: ActorManifest | null = null;
  if (!actorRaw) errors.push(`${actorDir}: thiếu atlas nhân vật ${actorDir}/manifest.json`);
  else {
    try {
      actors = parseActorManifest(actorRaw[1]);
    } catch (e) {
      errors.push(`${actorDir}: ${message(e)}`);
    }
  }
  const rooms: AtlasEntry[] = [];
  if (!actors) return { rooms, errors };
  for (const [dir, r] of raw) {
    if (dir === actorDir) continue;
    try {
      const m = parseRoomManifest(r);
      const dup = rooms.find((e) => e.regionId === m.id);
      if (dup) throw new Error(`phòng ${m.id} đã có atlas ở ${dup.dir}`);
      rooms.push({ regionId: m.id, dir, manifest: withActors(m, actors, { room: dir, actors: actorDir }) });
    } catch (e) {
      errors.push(`${dir}: ${message(e)}`);
    }
  }
  return { rooms, errors };
}

/**
 * Gộp atlas phòng với atlas nhân vật thành một manifest cho RoomView2D. Đường dẫn tệp đổi thành `<thư mục>/<tệp>`
 * (tương đối với src/assets/pixel/), khóa ảnh nạp theo đúng chuỗi đó. Tên tấm trùng nhau là lỗi.
 */
export function withActors(room: RoomManifest, actors: ActorManifest, dirs: { room: string; actors: string }): RoomManifest {
  const sheets: Record<string, SheetDef> = {};
  for (const [name, s] of Object.entries(room.sheets)) sheets[name] = { ...s, file: `${dirs.room}/${s.file}` };
  for (const [name, s] of Object.entries(actors.sheets)) {
    if (name in sheets) throw new Error(`Tấm ${name} có ở cả phòng ${room.id} và atlas nhân vật`);
    sheets[name] = { ...s, file: `${dirs.actors}/${s.file}` };
  }
  const sources: Record<string, Source> = {};
  for (const [k, v] of Object.entries(room.sources)) sources[`${dirs.room}/${k}`] = v;
  for (const [k, v] of Object.entries(actors.sources)) sources[`${dirs.actors}/${k}`] = v;
  return {
    ...room,
    layers: { nen: `${dirs.room}/${room.layers.nen}`, truoc: `${dirs.room}/${room.layers.truoc}` },
    sheets,
    sources,
  };
}
