import { DirectionalLight, Group, HemisphereLight, Mesh } from 'three';
import type { BufferGeometry, Material } from 'three';
import type { Interactable, RegionDef } from '../core/world/region';
import { AssetCache } from './AssetCache';

const COLOR = {
  ground: 0x8fd14f,
  wall: 0x8a5a3c,
  root: 0x5db04a,
  trunk: 0x7a5233,
  stone: 0xa89c8c,
};
const MARK: Record<Interactable['kind'], number> = {
  clue: 0xffd54a,
  encounter: 0xff6f7d,
  gate: 0xb79cf0,
  npc: 0xfff3d6,
  'care-bench': 0xfff3d6,
  'trace-shrine': 0xfff3d6,
};

// Dựng khối tạm từ RegionDef. Chỉ đọc dữ liệu; dispose trả mọi tham chiếu về AssetCache.
export class RegionScene {
  readonly group = new Group();
  private readonly held: string[] = [];
  private disposed = false;

  constructor(
    readonly def: RegionDef,
    private readonly cache: AssetCache,
  ) {
    this.group.name = `region:${def.id}`;
    this.buildGround();
    this.buildColliders();
    this.buildInteractables();
    this.buildProps();
    this.buildLights();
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
    const mesh = this.mesh(this.cache.box(w, 0.2, d), this.cache.toon(COLOR.ground), w / 2, -0.1, d / 2);
    mesh.castShadow = false;
  }

  private buildColliders(): void {
    for (const c of this.def.colliders) {
      if (c.kind === 'box') {
        const m = this.mesh(this.cache.box(c.w, 2, c.d), this.cache.toon(COLOR.wall), c.x, 1, c.z, true);
        m.rotation.y = c.rot ?? 0;
      } else {
        this.mesh(this.cache.cylinder(c.r, c.r, 1.5), this.cache.toon(COLOR.root), c.x, 0.75, c.z, true);
      }
    }
  }

  private buildInteractables(): void {
    for (const i of this.def.interactables) {
      const m = this.mesh(this.cache.cylinder(0.25, 0.25, 0.1), this.cache.toon(MARK[i.kind]), i.x, 0.05, i.z);
      m.castShadow = false;
      m.userData.interactableId = i.id;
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
    sun.position.set(w / 2 + 12, 22, d / 2 + 8);
    sun.target.position.set(w / 2, 0, d / 2);
    sun.castShadow = true;
    const half = Math.max(w, d) / 2 + 4;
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
