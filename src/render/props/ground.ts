import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { RegionDef } from '../../core/world/region';
import { P } from '../palette';
import { CAVE as CAVE_COLORS } from './cave';
import { PartBuilder } from './geo';
import { hash32, rng } from './scatter';

// T-110. Mặt đất: lưới ô vuông (hai tông xen kẽ theo chẵn lẻ i + j) để lưới hình thoi đọc được dưới camera 45°,
// cộng lớp đất ở mép đảo (ba dải) và vài rễ treo. Một BufferGeometry, màu theo đỉnh, không texture.

export const GROUND_CELLS = 20;

interface Ramp {
  a: number;
  b: number;
  pad: number;
  padAlt: number;
}
const GRASS: Ramp = { a: P.coSang, b: P.coGiua, pad: P.cat, padAlt: P.datNang };
const SAND: Ramp = { a: P.cat, b: P.datNang, pad: P.daSang, padAlt: P.daGiua };
const RAMP_BY_REGION: Record<string, Ramp> = { 'bai-da-chi-phuong': SAND };
/** T-137: nền tạm tím đen cho mọi phòng của Hang Rễ Gai (theo lục địa). T-138 thay. */
const CAVE: Ramp = { a: CAVE_COLORS.nenSang, b: CAVE_COLORS.nenToi, pad: CAVE_COLORS.nenPad, padAlt: CAVE_COLORS.nenPadAlt };
const RAMP_BY_CONTINENT: Record<string, Ramp> = { 'hang-re-gai': CAVE };

class Quads {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];
  private readonly c = new Color();

  /** Mặt phẳng bốn đỉnh theo thứ tự ngược chiều kim đồng hồ nhìn từ phía pháp tuyến. */
  quad(p: [number, number, number][], n: [number, number, number], color: number): void {
    this.c.setHex(color);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(...(p[i] as [number, number, number]));
      this.nor.push(...n);
      this.col.push(this.c.r, this.c.g, this.c.b);
    }
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
    return g;
  }
}

/** NPC đang hiện khi đủ mọi cờ yêu cầu (cùng điều kiện RegionScene.setFlags dùng cho mô hình). */
export function npcShown(it: { requiresFlags?: readonly string[] }, flags: readonly string[]): boolean {
  return (it.requiresFlags ?? []).every((f) => flags.includes(f));
}

/** Khóa biến thể của ground theo cờ: danh sách NPC có cờ đang hiện (rỗng với vùng không có NPC có cờ). */
export function groundVariant(def: RegionDef, flags: readonly string[]): string {
  return def.interactables
    .filter((i) => i.kind === 'npc' && i.requiresFlags && i.requiresFlags.length > 0 && npcShown(i, flags))
    .map((i) => i.id)
    .join(',');
}

/** Ô (i, j) có nằm trong bán kính ô quanh vật tương tác cần nền đất không. */
function padCells(def: RegionDef, cw: number, cd: number, flags: readonly string[]): Set<number> {
  const out = new Set<number>();
  const kinds = new Set(['npc', 'care-bench', 'trace-shrine', 'gate', 'observatory', 'brazier']);
  for (const it of def.interactables) {
    if (!kinds.has(it.kind)) continue;
    if (it.kind === 'npc' && !npcShown(it, flags)) continue; // T-160: NPC chưa hiện thì chưa có ô đất
    const i0 = Math.floor(it.x / cw);
    const j0 = Math.floor(it.z / cd);
    for (let di = -1; di <= 0; di++) for (let dj = -1; dj <= 0; dj++) out.add((i0 + di) * 1000 + (j0 + dj));
  }
  return out;
}

export function buildGround(def: RegionDef, flags: readonly string[] = []): BufferGeometry {
  const { w, d } = def.size;
  const ramp = RAMP_BY_REGION[def.id] ?? RAMP_BY_CONTINENT[def.continentId] ?? GRASS;
  const cw = w / GROUND_CELLS;
  const cd = d / GROUND_CELLS;
  const pads = padCells(def, cw, cd, flags);
  const q = new Quads();
  for (let i = 0; i < GROUND_CELLS; i++) {
    for (let j = 0; j < GROUND_CELLS; j++) {
      const x0 = i * cw;
      const z0 = j * cd;
      const odd = (i + j) % 2 === 1;
      const color = pads.has(i * 1000 + j) ? (odd ? ramp.padAlt : ramp.pad) : odd ? ramp.b : ramp.a;
      q.quad(
        [
          [x0, 0, z0],
          [x0, 0, z0 + cd],
          [x0 + cw, 0, z0 + cd],
          [x0 + cw, 0, z0],
        ],
        [0, 1, 0],
        color,
      );
    }
  }

  // Lớp đất ở mép: dải viền cỏ tối, đất nung, đất sẫm; đáy lởm chởm theo cột (xác định theo mã vùng).
  const rand = rng(hash32(`${def.id}:edge`));
  const rim = ramp === SAND ? P.datNang : ramp === CAVE ? CAVE_COLORS.vien : P.coToi;
  const bands: Array<[number, number]> = [
    [0, -0.35],
    [-0.35, -1.3],
  ];
  const edge = (a: [number, number], b: [number, number], nx: number, nz: number): void => {
    const n = GROUND_CELLS;
    for (let k = 0; k < n; k++) {
      const t0 = k / n;
      const t1 = (k + 1) / n;
      const depth = -(2.2 + Math.floor(rand() * 4) * 0.25);
      const pt = (t: number, y: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t];
      const alt = k % 2 === 0;
      const cols = [rim, alt ? P.datNung : P.datNang];
      bands.forEach(([y0, y1], bi) => q.quad([pt(t0, y0), pt(t1, y0), pt(t1, y1), pt(t0, y1)], [nx, 0, nz], cols[bi] as number));
      q.quad([pt(t0, -1.3), pt(t1, -1.3), pt(t1, depth), pt(t0, depth)], [nx, 0, nz], alt ? P.datSam : P.vienGo);
    }
  };
  // Thứ tự đỉnh ngược chiều kim đồng hồ nhìn từ ngoài.
  edge([w, d], [0, d], 0, 1); // nam (+z)
  edge([w, 0], [w, d], 1, 0); // đông (+x)
  edge([0, 0], [w, 0], 0, -1); // bắc (-z)
  edge([0, d], [0, 0], -1, 0); // tây (-x)

  const parts: BufferGeometry[] = [q.geometry()];

  // Rễ treo và đá lòi ra ở mép.
  const b = new PartBuilder();
  for (let k = 0; k < 6; k++) {
    const side = k % 4;
    const t = 0.15 + rand() * 0.7;
    const x = side === 0 ? w * t : side === 1 ? w + 0.05 : side === 2 ? w * t : -0.05;
    const z = side === 0 ? d + 0.05 : side === 1 ? d * t : side === 2 ? -0.05 : d * t;
    if (k < 3) b.cyl(0.3, 0.05, 1.6 + rand(), 5, P.goToi, { x, y: -2.4, z });
    else b.octa(0.42, P.daSang, { x, y: -0.9 - rand() * 0.6, z, sy: 0.6, sx: 1.3 });
  }
  parts.push(b.build());
  const g = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!g) throw new Error('buildGround: ghép thất bại');
  return g;
}
