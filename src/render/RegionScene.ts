import { DirectionalLight, Group, HemisphereLight, Mesh } from 'three';
import type { BufferGeometry, Material } from 'three';
import type { Interactable, RegionDef } from '../core/world/region';
import { clueView, encounterHighlighted, isTraceClueAnchor } from '../core/state/trace-clues';
import type { TraceState } from '../core/state/types';
import { AssetCache } from './AssetCache';
import { sunHorizontal, YAW_DEG } from './CameraRig';

const COLOR = {
  ground: 0x8fd14f,
  wall: 0x8a5a3c,
  root: 0x5db04a,
  trunk: 0x7a5233,
  stone: 0xa89c8c,
  slab: 0xb59a7a,
  slabMark: 0x5a3f2a,
  dome: 0xc9a77c,
};
// Mặt đất riêng cho vùng đá (T-079): tông cát ấm; vùng khác dùng COLOR.ground.
const GROUND_BY_REGION: Record<string, number> = { 'bai-da-chi-phuong': 0xcdb88a };
const MARK: Record<Interactable['kind'], number> = {
  clue: 0xffd54a,
  encounter: 0xff6f7d,
  gate: 0xb79cf0,
  npc: 0xfff3d6,
  'care-bench': 0xfff3d6,
  'trace-shrine': 0xfff3d6,
  'field-obstacle': 0xffc45a,
  observatory: 0xe8c27a,
};

// Dựng khối tạm từ RegionDef. Chỉ đọc dữ liệu; dispose trả mọi tham chiếu về AssetCache.
export class RegionScene {
  readonly group = new Group();
  private readonly held: string[] = [];
  private disposed = false;
  // Vách mưa ngược (T-058): dải hạt đi lên, hiện khi thiếu cờ mở của collider và ẩn khi đã có.
  private readonly rainWalls: Array<{ flag: string; group: Group; streaks: Mesh[] }> = [];
  private rainClock = 0;
  private readonly markers = new Map<string, Mesh>();

  constructor(
    readonly def: RegionDef,
    private readonly cache: AssetCache,
  ) {
    this.group.name = `region:${def.id}`;
    this.buildGround();
    this.buildColliders();
    this.buildRainWalls();
    this.buildInteractables();
    this.buildProps();
    this.buildLights();
    this.setTraces([]);
  }

  private mesh(
    g: { key: string; geometry: BufferGeometry },
    m: { key: string; material: Material },
    x: number,
    y: number,
    z: number,
    occluder = false,
  ): Mesh {
    this.held.push(g.key, m.key);
    const mesh = new Mesh(g.geometry, m.material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (occluder) mesh.userData.occluder = true;
    this.group.add(mesh);
    return mesh;
  }

  private buildGround(): void {
    const { w, d } = this.def.size;
    const mesh = this.mesh(this.cache.box(w, 0.2, d), this.cache.toon(GROUND_BY_REGION[this.def.id] ?? COLOR.ground), w / 2, -0.1, d / 2);
    mesh.castShadow = false;
  }

  private buildColliders(): void {
    for (const c of this.def.colliders) {
      if (c.openWhenFlag !== undefined) continue; // vẽ ở buildRainWalls
      if (c.kind === 'box') {
        const m = this.mesh(this.cache.box(c.w, 2, c.d), this.cache.toon(COLOR.wall), c.x, 1, c.z, true);
        m.rotation.y = c.rot ?? 0;
      } else {
        this.mesh(this.cache.cylinder(c.r, c.r, 1.5), this.cache.toon(COLOR.root), c.x, 0.75, c.z, true);
      }
    }
  }

  private buildRainWalls(): void {
    const tones = [0xffc45a, 0x9be36a, 0xff9a5c];
    for (const c of this.def.colliders) {
      if (c.openWhenFlag === undefined || c.kind !== 'box') continue;
      const group = new Group();
      group.position.set(c.x, 0, c.z);
      group.rotation.y = c.rot ?? 0;
      const streaks: Mesh[] = [];
      const n = Math.max(6, Math.round(c.w * 1.5));
      for (let k = 0; k < n; k++) {
        const g = this.cache.box(0.12, 1.6, 0.12);
        const m = this.cache.glow(tones[k % tones.length] as number, 0.55);
        this.held.push(g.key, m.key);
        const s = new Mesh(g.geometry, m.material);
        s.position.set(-c.w / 2 + ((k + 0.5) * c.w) / n, 1 + (k % 3) * 0.6, ((k * 7) % 5 - 2) * 0.1);
        s.userData.phase = (k * 0.37) % 1;
        group.add(s);
        streaks.push(s);
      }
      this.group.add(group);
      this.rainWalls.push({ flag: c.openWhenFlag, group, streaks });
    }
  }

  /** Cập nhật hiển thị theo cờ (chỉ đọc): vách mưa ẩn khi đã có cờ mở. */
  setFlags(flags: readonly string[]): void {
    for (const w of this.rainWalls) w.group.visible = !flags.includes(w.flag);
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

  /** Hạt mưa trôi lên rồi quay về chân vách. */
  update(dt: number): void {
    if (this.rainWalls.length === 0) return;
    this.rainClock += dt;
    for (const w of this.rainWalls) {
      if (!w.group.visible) continue;
      for (const s of w.streaks) s.position.y = ((this.rainClock * 0.9 + (s.userData.phase as number)) % 1) * 2.6 + 0.3;
    }
  }

  private buildInteractables(): void {
    for (const i of this.def.interactables) {
      const m = this.mesh(this.cache.cylinder(0.25, 0.25, 0.1), this.cache.toon(MARK[i.kind]), i.x, 0.05, i.z);
      m.castShadow = false;
      m.userData.interactableId = i.id;
      this.markers.set(i.id, m);
    }
  }

  private buildProps(): void {
    for (const p of this.def.props) {
      const s = p.scale ?? 1;
      if (p.modelId === 'khoi-cay') {
        const t = this.mesh(this.cache.cylinder(0.25, 0.3, 1.6), this.cache.toon(COLOR.trunk), p.x, 0.8 * s, p.z, true);
        const c = this.mesh(this.cache.cone(1.2, 2.4), this.cache.toon(COLOR.root), p.x, 2.6 * s, p.z, true);
        for (const o of [t, c]) o.scale.setScalar(s);
        t.position.y = 0.8 * s;
        c.position.y = (1.6 + 1.2) * s;
      } else if (p.modelId === 'phien-da') {
        // Phiến đá chỉ phương: bệ đá dài, ba vạch la bàn sẫm xòe ra phía mặt phiến.
        this.mesh(this.cache.box(5, 1.1, 1.6), this.cache.toon(COLOR.slab), p.x, 0.55, p.z, true);
        for (let k = 0; k < 3; k++) {
          const bar = this.mesh(this.cache.box(0.18, 0.05, 1.1), this.cache.toon(COLOR.slabMark), p.x + (k - 1) * 1.3, 1.13, p.z);
          bar.rotation.y = (k - 1) * 0.5;
          bar.castShadow = false;
        }
      } else if (p.modelId === 'vom-da') {
        // Vòm đá của Đài Quan Sát: thân tròn, mái vòm và chỗ đặt mốc nhô ra phía nam.
        this.mesh(this.cache.cylinder(2, 2.2, 1.6), this.cache.toon(COLOR.stone), p.x, 0.8, p.z, true);
        this.mesh(this.cache.sphere(1.9), this.cache.toon(COLOR.dome), p.x, 1.6, p.z, true);
        this.mesh(this.cache.box(0.8, 0.5, 0.8), this.cache.toon(COLOR.slab), p.x, 0.25, p.z + 2.9, true);
      } else {
        const m = this.mesh(this.cache.box(1.4, 1.1, 1.4), this.cache.toon(COLOR.stone), p.x, 0.55 * s, p.z, true);
        m.rotation.y = p.rot ?? 0;
        m.scale.setScalar(s);
      }
    }
  }

  private buildLights(): void {
    this.group.add(new HemisphereLight(0xdff4ff, 0x6b8f4a, 1.1));
    const sun = new DirectionalLight(0xfff1d6, 2.2);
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
    this.group.removeFromParent();
    // Đèn có shadow map riêng.
    this.group.traverse((o) => {
      const l = o as DirectionalLight;
      if (l.isDirectionalLight) l.shadow.dispose();
    });
    this.group.clear();
  }
}
