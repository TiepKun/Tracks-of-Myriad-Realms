import { Group, Mesh } from 'three';
import type { BufferGeometry, Material } from 'three';
import { AssetCache } from './AssetCache';

// T-059. Pet đi theo: khối tạm theo loài, chỉ hiển thị (vị trí do FollowTrail quyết định).
// Hướng: rotation.y = atan2(dx, dz), mặt ở +z cục bộ.
export class FollowerView {
  readonly group = new Group();
  private readonly held: string[] = [];
  private readonly body = new Group();
  private disposed = false;
  private t = 0;

  constructor(
    private readonly cache: AssetCache,
    readonly speciesId: string,
  ) {
    this.group.name = 'follower';
    this.group.add(this.body);
    this.build(speciesId);
  }

  private add(g: { key: string; geometry: BufferGeometry }, m: { key: string; material: Material }, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): Mesh {
    this.held.push(g.key, m.key);
    const mesh = new Mesh(g.geometry, m.material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = this.body.children.length < 2; // chỉ thân và tán đổ bóng (nhẹ cho FPS)
    this.body.add(mesh);
    return mesh;
  }

  private build(id: string): void {
    const c = this.cache;
    const eye = (x: number, y: number, z: number, r = 0.05): void => void this.add(c.sphere(r), c.toon(0x2b2233), x, y, z);
    if (id === 'nam-o') {
      this.add(c.cylinder(0.14, 0.18, 0.3), c.toon(0xfff0d0), 0, 0.15, 0); // thân
      this.add(c.sphere(0.3), c.toon(0xff5f7e), 0, 0.38, 0, 1, 0.65, 1); // tán
      this.add(c.sphere(0.06), c.toon(0xfff6dd), 0.12, 0.55, 0.12);
      this.add(c.sphere(0.05), c.toon(0xfff6dd), -0.14, 0.5, -0.04);
      eye(-0.07, 0.2, 0.16);
      eye(0.07, 0.2, 0.16);
    } else if (id === 'bo-den') {
      this.add(c.sphere(0.26), c.toon(0xffc83d), 0, 0.3, 0, 1.1, 0.6, 1.3); // thân dẹt
      this.add(c.sphere(0.12), c.glow(0xfff2a0, 0.85), 0, 0.3, -0.3); // đốm sáng
      this.add(c.sphere(0.11), c.toon(0x5a3d2b), 0, 0.3, 0.3);
      eye(-0.05, 0.34, 0.39, 0.035);
      eye(0.05, 0.34, 0.39, 0.035);
    } else if (id === 'oc-bac-thang') {
      this.add(c.box(0.3, 0.14, 0.5), c.toon(0xf5c6a0), 0, 0.09, 0); // thân
      this.add(c.sphere(0.24), c.toon(0x9bd35a), 0, 0.33, -0.08); // vỏ
      this.add(c.sphere(0.15), c.toon(0xd8ee8a), 0, 0.43, -0.08);
      eye(-0.07, 0.17, 0.26);
      eye(0.07, 0.17, 0.26);
    } else if (id === 'cu-la-ban') {
      this.add(c.sphere(0.3), c.toon(0xb98a5a), 0, 0.35, 0, 1, 1.1, 1); // thân
      this.add(c.sphere(0.2), c.toon(0xffe9c0), 0, 0.3, 0.12, 1, 1, 0.7); // bụng
      this.add(c.cone(0.08, 0.2), c.toon(0x8a5f38), -0.16, 0.7, 0);
      this.add(c.cone(0.08, 0.2), c.toon(0x8a5f38), 0.16, 0.7, 0);
      eye(-0.1, 0.45, 0.25, 0.07);
      eye(0.1, 0.45, 0.25, 0.07);
    } else {
      this.add(c.sphere(0.28), c.toon(0xc9a0ff), 0, 0.3, 0);
      eye(-0.08, 0.38, 0.25);
      eye(0.08, 0.38, 0.25);
    }
  }

  /** Đặt vị trí/hướng và nhún nhẹ (chỉ hiển thị). */
  update(x: number, z: number, facing: number, dt: number, moving: boolean): void {
    this.t += dt * (moving ? 10 : 3);
    this.group.position.set(x, 0, z);
    this.group.rotation.y = facing;
    this.body.position.y = Math.abs(Math.sin(this.t)) * (moving ? 0.08 : 0.015);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const k of this.held) this.cache.release(k);
    this.held.length = 0;
    this.group.removeFromParent();
    this.group.clear();
  }
}
