import {
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three';
import type { BufferGeometry, DataTexture, Material } from 'three';
import type { Collider, Interactable, RegionDef } from '../core/world/region';
import { clueView, encounterHighlighted, isTraceClueAnchor } from '../core/state/trace-clues';
import type { TraceState } from '../core/state/types';
import { AssetCache } from './AssetCache';
import { sunHorizontal, YAW_DEG } from './CameraRig';
import { P } from './palette';
import { groundHeight } from '../core/world/ground';
import { isStill } from './still';
import { brazierBase, brazierCold, brazierFlame, thornCluster } from './props/cave';
import { buildGround, GROUND_CELLS, groundVariant } from './props/ground';
import { PartBuilder } from './props/geo';
import * as M from './props/models';
import { rainTexture } from './props/rain';
import { scatter } from './props/scatter';
import type { Spot } from './props/scatter';

const MARK: Record<Interactable['kind'], number> = {
  clue: P.den,
  encounter: P.tanGiua,
  gate: P.daSang,
  npc: P.kem,
  'care-bench': P.kem,
  'trace-shrine': P.kem,
  'field-obstacle': P.khan,
  observatory: P.cat,
  brazier: P.aoCam,
};

/** Cổng Khe Gai ở Lối Rễ (T-137): cụm gai tím tạm thay khung cổng đá, không có đèn lồng. */
const KHE_GAI = 'khe-gai';

/** Cạnh trên của vách mưa và chiều cao các lớp. */
const RAIN_H = 3.9;
const CLIFF_H = 2.2;
/** Thời gian bậc đá mọc lên sau khi Ốc dựng bậc (khớp dải Dựng Bậc 8 khung x 110 ms). */
const STAIR_GROW_SEC = 0.7;

interface Place {
  x: number;
  y: number;
  z: number;
  ry: number;
  s: number;
}

// Dựng cảnh từ RegionDef (T-110: môi trường pixel 2.5D, đạo cụ low-poly một mesh một vật liệu, màu theo bảng A).
// Chỉ đọc dữ liệu; dispose trả mọi tham chiếu về AssetCache.
export class RegionScene {
  readonly group = new Group();
  private readonly held: string[] = [];
  private disposed = false;
  // Vách mưa ngược (T-058): hiện khi thiếu cờ mở của collider và ẩn khi đã có.
  private readonly rainWalls: Array<{ flag: string; group: Group; layers: DataTexture[] }> = [];
  private readonly ownedTextures: DataTexture[] = [];
  private readonly ownedMaterials: Material[] = [];
  private readonly ownedGeometries: BufferGeometry[] = [];
  private readonly instanced: InstancedMesh[] = [];
  private readonly spinners: Mesh[] = [];
  private rainClock = 0;
  private readonly markers = new Map<string, Mesh>();
  // T-128: gờ đá và bậc dựng được. Bậc hiện khi có cờ; vừa có cờ trong lúc đang chơi thì mọc lên dần.
  private readonly ledgeStairs: Array<{ flag: string; mesh: Mesh; t: number; shown: boolean }> = [];
  private ledgeFlagsSeen = false;
  // T-137: Khe Gai (gai tím, tan khi có cờ kết demo), gai chặn cửa phòng hang, lửa Đài Lửa Tinh. Khối tạm.
  private readonly kheGai: Array<{ flags: readonly string[]; mesh: Mesh }> = [];
  private readonly doorThorns = new Map<string, Mesh>();
  private readonly braziers = new Map<string, { flame: Mesh; cold: Mesh }>();
  // T-140: NPC có cờ (Nhạn ở Trạm sau khi được cứu) chỉ hiện khi đủ cờ; mô hình và dấu cùng ẩn/hiện.
  private readonly npcs: Array<{ id: string; flags: readonly string[]; meshes: Mesh[] }> = [];
  private readonly cave: boolean;
  private groundMesh: Mesh | null = null;
  private groundKey = '';

  constructor(
    readonly def: RegionDef,
    private readonly cache: AssetCache,
    initialFlags: readonly string[] = [],
  ) {
    this.group.name = `region:${def.id}`;
    this.cave = def.continentId === 'hang-re-gai';
    this.buildGround(initialFlags);
    this.buildLedges();
    this.buildColliders();
    this.buildRainWalls();
    this.buildInteractables();
    this.buildProps();
    this.buildScatter();
    this.buildLights();
    this.setTraces([]);
  }

  /** Mesh một vật liệu toon theo đỉnh; geometry dựng một lần theo khóa. */
  private part(key: string, create: () => BufferGeometry, p: Partial<Place>, occluder = false): Mesh {
    const g = this.cache.built(key, create);
    const m = this.cache.toonVertex();
    this.held.push(g.key, m.key);
    const mesh = new Mesh(g.geometry, m.material);
    mesh.position.set(p.x ?? 0, p.y ?? 0, p.z ?? 0);
    mesh.rotation.y = p.ry ?? 0;
    if (p.s !== undefined) mesh.scale.setScalar(p.s);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (occluder) mesh.userData.occluder = true;
    this.group.add(mesh);
    return mesh;
  }

  /** Nhiều bản của một mô hình trong một lượt vẽ. */
  private many(key: string, create: () => BufferGeometry, at: Place[], shadow: boolean): InstancedMesh | null {
    if (at.length === 0) return null;
    const g = this.cache.built(key, create);
    const m = this.cache.toonVertex();
    this.held.push(g.key, m.key);
    const mesh = new InstancedMesh(g.geometry, m.material, at.length);
    const mat = new Matrix4();
    const q = new Quaternion();
    const up = new Vector3(0, 1, 0);
    at.forEach((a, i) => {
      mat.compose(new Vector3(a.x, a.y, a.z), q.setFromAxisAngle(up, a.ry), new Vector3(a.s, a.s, a.s));
      mesh.setMatrixAt(i, mat);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    this.group.add(mesh);
    this.instanced.push(mesh);
    return mesh;
  }

  private nearProp(x: number, z: number): boolean {
    return this.def.props.some((p) => Math.hypot(p.x - x, p.z - z) < 0.6);
  }

  private buildGround(flags: readonly string[]): void {
    const g = this.groundFor(flags);
    const m = this.cache.toonVertex();
    this.held.push(m.key);
    const mesh = new Mesh(g.geometry, m.material);
    mesh.receiveShadow = true;
    this.groundMesh = mesh;
    this.group.add(mesh);
  }

  /** Ground theo biến thể cờ (T-160: ô đất NPC có cờ); giữ một tham chiếu tới khóa hiện dùng. */
  private groundFor(flags: readonly string[]): { geometry: BufferGeometry } {
    const variant = groundVariant(this.def, flags);
    const g = this.cache.built(`ground:${this.def.id}:${variant}`, () => buildGround(this.def, flags));
    this.held.push(g.key);
    this.groundKey = g.key;
    return g;
  }

  private refreshGround(flags: readonly string[]): void {
    const mesh = this.groundMesh;
    if (!mesh || this.groundKey === `ground:${this.def.id}:${groundVariant(this.def, flags)}`) return;
    const old = this.groundKey;
    mesh.geometry = this.groundFor(flags).geometry;
    this.cache.release(old);
    const at = this.held.indexOf(old);
    if (at >= 0) this.held.splice(at, 1);
  }

  private buildColliders(): void {
    const fences: Place[] = [];
    for (const c of this.def.colliders) {
      if (c.ledgeId !== undefined) continue; // vẽ ở buildLedges
      if (c.openWhenFlag !== undefined) continue; // vẽ ở buildRainWalls
      if (this.nearProp(c.x, c.z)) continue; // đã vẽ bằng đạo cụ (đá, phiến, vòm)
      if (c.kind === 'circle') {
        this.part(`mound:${c.r}`, () => M.rootMound(c.r), { x: c.x, z: c.z }, true);
        continue;
      }
      const thin = Math.min(c.w, c.d) <= 1.2 && Math.max(c.w, c.d) >= 8;
      if (thin) {
        this.fenceLine(c, fences);
      } else if (this.def.id === 'tram-giao-gioi' && c.w >= 6 && c.d >= 4) {
        this.part('house', M.stationHouse, { x: c.x, z: c.z }, true);
      } else if (Math.max(c.w, c.d) <= 2) {
        this.part('crate', M.crate, { x: c.x, z: c.z, ry: c.rot ?? 0 }, true);
      } else {
        this.part(`cliff:${c.w}:${c.d}`, () => M.rootCliff(c.w, c.d, CLIFF_H), { x: c.x, z: c.z, ry: c.rot ?? 0 }, true);
      }
    }
    this.many('fence', M.fenceSegment, fences, true);
  }

  /** Hàng rào dọc một collider mỏng, đoạn 1,5 m co giãn nhẹ cho vừa. */
  private fenceLine(c: Extract<Collider, { kind: 'box' }>, out: Place[]): void {
    const alongX = c.w >= c.d;
    const len = alongX ? c.w : c.d;
    const n = Math.max(1, Math.round(len / 1.5));
    const step = len / n;
    for (let k = 0; k < n; k++) {
      const t = -len / 2 + (k + 0.5) * step;
      out.push({ x: c.x + (alongX ? t : 0), y: 0, z: c.z + (alongX ? 0 : t), ry: alongX ? 0 : Math.PI / 2, s: step / 1.5 });
    }
  }

  private buildRainWalls(): void {
    for (const c of this.def.colliders) {
      if (c.openWhenFlag === undefined || c.kind !== 'box' || c.ledgeId !== undefined) continue;
      const group = new Group();
      group.position.set(c.x, 0, c.z);
      group.rotation.y = c.rot ?? 0;
      const half = c.w / 2;

      // Hai trụ đá, lõi sáng.
      group.add(this.part(`rain-pillars:${c.w}`, () => M.rainPillars(half), {}, true));

      // Hai lớp mưa lệch sâu, cuộn lên theo texture; lớp trước vẽ sau cùng, không ghi độ sâu.
      const layers: DataTexture[] = [];
      for (const [i, z] of [-0.26, 0.26].entries()) {
        const tex = rainTexture(i as 0 | 1);
        tex.repeat.set(c.w / 5.4, 1.25);
        tex.offset.y = i * 0.5;
        this.ownedTextures.push(tex);
        layers.push(tex);
        const mat = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: DoubleSide, opacity: i === 0 ? 0.95 : 0.8 });
        this.ownedMaterials.push(mat);
        const geo = new PlaneGeometry(c.w, RAIN_H);
        this.ownedGeometries.push(geo);
        const sheet = new Mesh(geo, mat);
        sheet.position.set(0, RAIN_H / 2 + 0.05, z);
        sheet.renderOrder = 2;
        group.add(sheet);
      }

      // Vệt nền ướt dưới chân và quầng sáng nhẹ: đọc ra "đây là vật chắn".
      for (const [wide, depth, color, opacity] of [
        [c.w + 1.2, 3.2, P.muc, 0.5],
        [c.w + 0.4, 1.4, P.giot, 0.3],
      ] as const) {
        const mat = new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        this.ownedMaterials.push(mat);
        const geo = new PlaneGeometry(wide, depth);
        this.ownedGeometries.push(geo);
        const wet = new Mesh(geo, mat);
        wet.rotation.x = -Math.PI / 2;
        wet.position.set(0, 0.03 + (opacity < 0.4 ? 0.01 : 0), 0);
        wet.renderOrder = 1;
        group.add(wet);
      }
      this.group.add(group);
      this.rainWalls.push({ flag: c.openWhenFlag, group, layers });
    }
  }

  /** Gờ Đá (T-128): khối đá luôn có; bậc đá ẩn tới khi có cờ. */
  private buildLedges(): void {
    for (const l of this.def.ledges ?? []) {
      this.part(`ledge:${this.def.id}:${l.id}`, () => M.ledgeBlock(l.w, l.d, l.h), { x: l.x, z: l.z }, true);
      const stairs = this.part(`ledge-steps:${this.def.id}:${l.id}`, () => M.stoneSteps(l.steps), {}, true);
      stairs.visible = false;
      this.ledgeStairs.push({ flag: l.flag, mesh: stairs, t: 0, shown: false });
    }
  }

  /** Độ cao mặt đứng tại điểm khi đã dựng bậc (mặt gờ hoặc bậc), 0 ngoài gờ. */
  private topAt(x: number, z: number): number {
    return groundHeight(this.def, x, z, (this.def.ledges ?? []).map((l) => l.flag));
  }

  /** Cập nhật hiển thị theo cờ (chỉ đọc): vách mưa ẩn khi đã có cờ mở, bậc đá hiện, vật trên gờ hiện. */
  setFlags(flags: readonly string[]): void {
    this.refreshGround(flags);
    for (const w of this.rainWalls) w.group.visible = !flags.includes(w.flag);
    for (const s of this.ledgeStairs) {
      const on = flags.includes(s.flag);
      if (on && !s.shown) {
        s.mesh.visible = true;
        s.t = this.ledgeFlagsSeen && !isStill() ? 0 : 1; // vừa dựng trong lúc chơi thì mọc lên dần; tải vùng đã có bậc thì có ngay
        s.mesh.scale.y = Math.max(0.001, s.t);
      }
      s.shown = on;
      if (!on) s.mesh.visible = false;
    }
    this.ledgeFlagsSeen = true;
    for (const k of this.kheGai) k.mesh.scale.y = k.flags.every((f) => flags.includes(f)) ? 0.35 : 1; // khe đã mở: gai thấp xuống
    for (const i of this.def.interactables) {
      const m = this.markers.get(i.id);
      if (m && i.kind === 'clue' && i.requiresFlags && !isTraceClueAnchor(i.id)) m.visible = i.requiresFlags.every((f) => flags.includes(f));
    }
    for (const n of this.npcs) {
      const on = n.flags.every((f) => flags.includes(f));
      for (const mesh of n.meshes) mesh.visible = on;
      n.meshes[0]!.userData.occluder = on; // tia làm mờ vật che không xét `visible`: NPC đang ẩn không được tính là vật che
    }
  }

  /** Màu ô nền (hex đỉnh đầu của ô) tại chân từng NPC (đầu dò e2e, T-160). */
  npcGroundColors(): Record<string, string> {
    const geo = this.groundMesh?.geometry;
    const out: Record<string, string> = {};
    if (!geo) return out;
    const col = geo.getAttribute('color');
    const { w, d } = this.def.size;
    for (const i of this.def.interactables) {
      if (i.kind !== 'npc') continue;
      // Ô đất của NPC phủ ô chứa nó và các ô lùi một về phía gốc (padCells): lấy ô (i0 - 1, j0 - 1).
      const ci = Math.max(0, Math.floor(i.x / (w / GROUND_CELLS)) - 1);
      const cj = Math.max(0, Math.floor(i.z / (d / GROUND_CELLS)) - 1);
      const k = (ci * GROUND_CELLS + cj) * 6;
      out[i.id] = [col.getX(k), col.getY(k), col.getZ(k)].map((v) => v.toFixed(3)).join(',');
    }
    return out;
  }

  /** NPC đang hiện trong vùng (đầu dò e2e, T-140). */
  visibleNpcs(): string[] {
    return this.def.interactables.filter((i) => i.kind === 'npc' && (this.npcs.find((n) => n.id === i.id)?.meshes[0]?.visible ?? true)).map((i) => i.id);
  }

  /** Manh mối của dấu vết ẩn khi chưa theo dấu mờ, đổi màu khi đã xem; điểm gặp nổi bật khi đã mở (T-079). */
  setTraces(traces: readonly TraceState[]): void {
    for (const i of this.def.interactables) {
      const m = this.markers.get(i.id);
      if (!m) continue;
      if (i.kind === 'clue' && isTraceClueAnchor(i.id)) {
        const v = clueView(traces, i.id);
        m.visible = v !== 'an';
        m.scale.setScalar(v === 'moi' ? 1.6 : 1);
      } else if (i.kind === 'encounter') {
        const on = encounterHighlighted(traces, i.id);
        m.scale.set(on ? 2.4 : 1, on ? 3 : 1, on ? 2.4 : 1);
      }
    }
  }

  /**
   * Phòng hang (T-137, chỉ đọc): cửa đi tiếp còn khóa thì có gai chặn; điểm gặp đã xong thì ẩn dấu; Đài đã thắp thì có lửa.
   * `view` lấy từ `dungeonRegionView` của core.
   */
  setDungeon(view: { lockedGates: readonly string[]; clearedEncounters: readonly string[] }, litBraziers: readonly string[]): void {
    for (const [gateId, mesh] of this.doorThorns) mesh.visible = view.lockedGates.includes(gateId);
    for (const i of this.def.interactables) {
      if (i.kind !== 'encounter') continue;
      const m = this.markers.get(i.id);
      if (m) m.visible = !view.clearedEncounters.includes(i.id);
    }
    const lit = litBraziers.includes(this.def.id); // một Đài mỗi phòng, khóa theo id phòng
    for (const b of this.braziers.values()) {
      b.flame.visible = lit;
      b.cold.visible = !lit;
    }
  }

  /** Mưa trôi lên theo texture, đĩa Đài Dò Vết xoay quanh Y. */
  update(dt: number): void {
    for (const s of this.ledgeStairs) {
      if (s.shown && s.t < 1) {
        s.t = isStill() ? 1 : Math.min(1, s.t + dt / STAIR_GROW_SEC);
        s.mesh.scale.y = Math.max(0.001, 1 - (1 - s.t) ** 3);
      }
    }
    if (isStill()) return; // T-115: e2e tạm dừng hoạt ảnh nền
    this.rainClock += dt;
    for (const w of this.rainWalls) {
      if (!w.group.visible) continue;
      w.layers.forEach((t, i) => {
        t.offset.y = (t.offset.y - dt * (i === 0 ? 0.55 : 0.38)) % 1;
      });
    }
    for (const s of this.spinners) s.rotation.y = this.rainClock * 0.8;
  }

  private buildInteractables(): void {
    const { w } = this.def.size;
    for (const i of this.def.interactables) {
      const top = i.requiresFlags ? this.topAt(i.x, i.z) : 0; // vật đặt trên mặt gờ thì nâng theo
      const m = this.part(`mark:${i.kind}`, () => markGeometry(MARK[i.kind]), { x: i.x, y: top + 0.05, z: i.z });
      m.castShadow = false;
      m.userData.interactableId = i.id;
      this.markers.set(i.id, m);

      if (i.kind === 'care-bench') this.part('bench', M.careBench, { x: i.x, z: i.z }, true);
      else if (i.kind === 'npc') {
        const body = i.id === 'nhan' ? this.part('nhan', M.nhan, { x: i.x, z: i.z }, true) : this.part('diep', M.diep, { x: i.x, z: i.z }, true);
        if (i.requiresFlags && i.requiresFlags.length > 0) {
          body.visible = m.visible = false; // chưa đủ cờ cho tới khi setFlags báo
          body.userData.occluder = false;
          this.npcs.push({ id: i.id, flags: i.requiresFlags, meshes: [body, m] });
        }
      }
      else if (i.kind === 'trace-shrine') {
        this.part('shrine', M.shrineBase, { x: i.x, z: i.z }, true);
        this.spinners.push(this.part('shrine-disc', M.shrineDisc, { x: i.x, y: M.SHRINE_DISC_Y, z: i.z }));
      } else if (i.kind === 'brazier') {
        this.part('brazier', brazierBase, { x: i.x, z: i.z }, true);
        const flame = this.part('brazier-flame', brazierFlame, { x: i.x, z: i.z });
        const cold = this.part('brazier-cold', brazierCold, { x: i.x, z: i.z });
        flame.visible = false;
        this.braziers.set(i.id, { flame, cold });
      } else if (i.kind === 'gate') {
        // Cổng nằm ở rìa: mở dọc trục nào thì xoay cho khung cổng vuông góc với lối đi.
        const side = i.x < 5 || i.x > w - 5;
        const ry = side ? Math.PI / 2 : 0;
        if (i.id === KHE_GAI) {
          const mesh = this.part('khe-gai', () => thornCluster(3.4, 9), { x: i.x, z: i.z, ry }, true);
          this.kheGai.push({ flags: i.requiresFlags ?? [], mesh });
          continue;
        }
        const rung = i.id === 'cong-loi-re';
        this.part(rung ? 'gate-rung' : 'gate', () => M.gateStone(rung), { x: i.x, z: i.z, ry }, true);
        if (this.cave) {
          // Gai chặn cửa phòng (ẩn tới khi setDungeon báo cửa còn khóa).
          const thorns = this.part('door-thorns', () => thornCluster(3, 6), { x: i.x, z: i.z, ry }, true);
          thorns.visible = false;
          this.doorThorns.set(i.id, thorns);
        }
      }
    }
  }

  private buildProps(): void {
    for (const p of this.def.props) {
      const s = p.scale ?? 1;
      if (p.modelId === 'khoi-cay') this.part('tree', M.tree, { x: p.x, z: p.z, ry: p.rot ?? 0, s }, true);
      else if (p.modelId === 'phien-da') this.part('slab', M.slab, { x: p.x, z: p.z }, true);
      else if (p.modelId === 'vom-da') this.part('observatory', M.observatory, { x: p.x, z: p.z }, true);
      else this.part('rock', M.rockBig, { x: p.x, z: p.z, ry: p.rot ?? p.x * 1.7, s }, true);
    }
  }

  /** Cỏ nhỏ, nấm, đá nhỏ, đèn lồng bên cổng: một lượt vẽ mỗi loại. */
  private buildScatter(): void {
    const at = (spots: Spot[], scale: (r: number) => number): Place[] => spots.map((s) => ({ x: s.x, y: 0, z: s.z, ry: s.r * 6.28, s: scale(s.r) }));
    const sand = this.def.id === 'bai-da-chi-phuong';
    const forest = this.def.id === 'loi-re';
    if (!sand && !this.cave) {
      const tufts = scatter(this.def, 'tuft', forest ? 70 : 50, { margin: 0.3 });
      this.many('tuft', () => M.tuft(false), at(tufts.filter((_, i) => i % 5 !== 0), (r) => 0.7 + r * 0.4), false);
      this.many('tuft-flower', () => M.tuft(true), at(tufts.filter((_, i) => i % 5 === 0), (r) => 0.9 + r * 0.4), false);
      this.many('mush-big', M.mushroomBig, at(scatter(this.def, 'mush-big', forest ? 6 : 2), (r) => 0.8 + r * 0.5), false);
      this.many('mush-small', M.mushroomSmall, at(scatter(this.def, 'mush-small', forest ? 14 : 5), (r) => 0.9 + r * 0.4), false);
    }
    this.many('rock-small', M.rockSmall, at(scatter(this.def, 'rock-small', sand ? 22 : 9), (r) => 0.8 + r * 0.9), false);

    const lamps: Place[] = [];
    const { w } = this.def.size;
    for (const i of this.def.interactables) {
      if (i.kind !== 'gate' || i.id === KHE_GAI) continue;
      const side = i.x < 5 || i.x > w - 5;
      for (const sgn of [-1, 1]) {
        // Cột đứng cách tâm cổng 3,4 m dọc khung cổng, tay đòn hướng về cổng.
        lamps.push(
          side
            ? { x: i.x + 0.8, y: 0, z: i.z + sgn * 3.4, ry: sgn > 0 ? Math.PI / 2 : -Math.PI / 2, s: 1 }
            : { x: i.x + sgn * 3.4, y: 0, z: i.z + 0.8, ry: sgn > 0 ? Math.PI : 0, s: 1 },
        );
      }
    }
    this.many('lantern', M.lantern, lamps, false);
  }

  private buildLights(): void {
    this.group.add(new HemisphereLight(0xfff3e0, 0xe8d4c8, LIGHT.hemi));
    const sun = new DirectionalLight(0xffffff, LIGHT.sun);
    const { w, d } = this.def.size;
    // T-109: sáng từ trên-trái màn hình theo yaw camera (cách 14,4 m ngang như bản cũ, cao 22 m).
    const toSun = sunHorizontal((YAW_DEG * Math.PI) / 180);
    sun.position.set(w / 2 + toSun.x * 14.4, 22, d / 2 + toSun.z * 14.4);
    sun.target.position.set(w / 2, 0, d / 2);
    sun.castShadow = true;
    const half = Math.hypot(w, d) / 2 + 2; // vùng vuông xoay so với hướng sáng nên cần phủ đường chéo
    const cam = sun.shadow.camera;
    cam.left = -half;
    cam.right = half;
    cam.top = half;
    cam.bottom = -half;
    cam.far = 80;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.05;
    this.group.add(sun, sun.target);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const k of this.held) this.cache.release(k);
    this.held.length = 0;
    for (const m of this.instanced) m.dispose();
    for (const t of this.ownedTextures) t.dispose();
    for (const m of this.ownedMaterials) m.dispose();
    for (const g of this.ownedGeometries) g.dispose();
    this.group.removeFromParent();
    // Đèn có shadow map riêng.
    this.group.traverse((o) => {
      const l = o as DirectionalLight;
      if (l.isDirectionalLight) l.shadow.dispose();
    });
    this.group.clear();
  }
}

/** Ánh sáng: tổng hemi + sun ở bậc sáng nhất gần 1 để màu bảng giữ nguyên ở mặt hướng sáng. */
export const LIGHT = { hemi: 1.55, sun: 1.75 };

function markGeometry(color: number): BufferGeometry {
  return new PartBuilder().cyl(0.25, 0.25, 0.1, 12, color).build();
}
