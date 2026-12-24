import type { Collider } from '../../core/world/region';
import type { Clip, Sheet } from './pixel';
import type { RoomProjection } from './project';

// T-153. Mô tả atlas của một phòng pixel 2D (src/assets/pixel/<phòng>/manifest.json, do scripts/pixel/xuat-phong-mau.py
// sinh). Mỗi tấm theo `Sheet` của pixel.ts: khung đều nhau, điểm chân `ax`, `ay`. Vật có vật cản ghi lại collider mà
// nó vẽ cho (test so với dữ liệu vùng thật). Kiểm hình dạng khi nạp để JSON hỏng báo lỗi rõ thay vì vẽ sai.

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

export interface RoomManifest {
  id: string;
  proj: RoomProjection;
  /** `nen`: sàn, vách bắc, vách hai bên, cửa (vẽ trước mọi thứ). `truoc`: Khe Gai ở mép nam (vẽ sau nhân vật). */
  layers: { nen: string; truoc: string };
  sheets: Record<string, SheetDef>;
  props: PropDef[];
  gates: GateArtDef[];
  hud: { name: { sheet: string; x: number; y: number; text: string } };
  /** Nguồn từng tệp: nét Codex dùng nguyên, hay ghép tạm từ hàm của Codex (chờ vẽ lại). */
  sources: Record<string, 'codex' | 'ghep-tam'>;
}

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

/** Đọc và kiểm manifest (JSON đã parse). Ném lỗi kèm đường dẫn trường khi sai. */
export function parseRoomManifest(raw: unknown): RoomManifest {
  if (!isObj(raw)) throw new Error('manifest phải là object');
  const p = obj(raw, 'proj', 'manifest');
  const proj: RoomProjection = {
    ppmX: num(p, 'ppmX', 'proj'), ppmZ: num(p, 'ppmZ', 'proj'), ppmY: num(p, 'ppmY', 'proj'),
    left: num(p, 'left', 'proj'), top: num(p, 'top', 'proj'), w: num(p, 'w', 'proj'), h: num(p, 'h', 'proj'),
  };
  const sheets: Record<string, SheetDef> = {};
  for (const [name, s] of Object.entries(obj(raw, 'sheets', 'manifest'))) {
    const where = `sheets.${name}`;
    if (!isObj(s)) throw new Error(`${where} phải là object`);
    const clips: Record<string, Clip> = {};
    for (const [c, clip] of Object.entries(obj(s, 'clips', where))) clips[c] = parseClip(clip, `${where}.clips.${c}`);
    const sheet: SheetDef = {
      file: str(s, 'file', where), w: num(s, 'w', where), h: num(s, 'h', where), ax: num(s, 'ax', where), ay: num(s, 'ay', where),
      cols: num(s, 'cols', where), clips,
    };
    if (!(sheet.w > 0 && sheet.h > 0 && sheet.cols >= 1)) throw new Error(`${where}: cỡ khung phải dương`);
    sheets[name] = sheet;
  }
  const sheetRef = (o: Obj, where: string): string => {
    const s = str(o, 'sheet', where);
    if (!(s in sheets)) throw new Error(`${where}.sheet "${s}" không có trong sheets`);
    return s;
  };
  const props = arr(raw, 'props', 'manifest').map((v, i): PropDef => {
    const where = `props[${i}]`;
    if (!isObj(v)) throw new Error(`${where} phải là object`);
    return {
      id: str(v, 'id', where), sheet: sheetRef(v, where), x: num(v, 'x', where), z: num(v, 'z', where), sortZ: num(v, 'sortZ', where),
      collider: parseCollider(v.collider, `${where}.collider`),
    };
  });
  const gates = arr(raw, 'gates', 'manifest').map((v, i): GateArtDef => {
    const where = `gates[${i}]`;
    if (!isObj(v)) throw new Error(`${where} phải là object`);
    if (typeof v.whenLocked !== 'boolean') throw new Error(`${where}.whenLocked phải là boolean`);
    return {
      gateId: str(v, 'gateId', where), sheet: sheetRef(v, where), x: num(v, 'x', where), z: num(v, 'z', where), sortZ: num(v, 'sortZ', where),
      whenLocked: v.whenLocked,
    };
  });
  const layers = obj(raw, 'layers', 'manifest');
  const name = obj(obj(raw, 'hud', 'manifest'), 'name', 'hud');
  const sources: RoomManifest['sources'] = {};
  for (const [k, v] of Object.entries(obj(raw, 'sources', 'manifest'))) {
    if (v !== 'codex' && v !== 'ghep-tam') throw new Error(`sources.${k} phải là codex hoặc ghep-tam`);
    sources[k] = v;
  }
  return {
    id: str(raw, 'id', 'manifest'),
    proj,
    layers: { nen: str(layers, 'nen', 'layers'), truoc: str(layers, 'truoc', 'layers') },
    sheets,
    props,
    gates,
    hud: { name: { sheet: sheetRef(name, 'hud.name'), x: num(name, 'x', 'hud.name'), y: num(name, 'y', 'hud.name'), text: str(name, 'text', 'hud.name') } },
    sources,
  };
}
