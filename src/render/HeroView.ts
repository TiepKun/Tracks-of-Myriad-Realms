import { CapsuleGeometry, Group, Mesh } from 'three';
import type { BufferGeometry, Material } from 'three';
import { AssetCache } from './AssetCache';

const BODY = 0xff9e6b;
const HEAD = 0xfff3d6;

// Nhân vật tạm: thân trụ bo tròn + đầu cầu + mũi chỉ hướng. Chỉ hiển thị, không giữ luật.
// Hướng: rotation.y = atan2(dx, dz), mũi nằm ở +z cục bộ.
export class HeroView {
  readonly group = new Group();
  private readonly held: string[] = [];
  private disposed = false;

  constructor(private readonly cache: AssetCache) {
    this.group.name = 'hero';
    const body = cache.acquire('cap:0.35:0.9', () => new CapsuleGeometry(0.35, 0.9, 4, 12));
    this.add('cap:0.35:0.9', body, cache.toon(BODY), 0, 0.8, 0);
    const head = cache.sphere(0.3);
    this.add(head.key, head.geometry, cache.toon(HEAD), 0, 1.4, 0);
    const nose = cache.cone(0.1, 0.25);
    const n = this.add(nose.key, nose.geometry, cache.toon(BODY), 0, 1.4, 0.34);
    n.rotation.x = Math.PI / 2;
  }

  private add(
    gKey: string,
    geometry: BufferGeometry,
    m: { key: string; material: Material },
    x: number,
    y: number,
    z: number,
  ): Mesh {
    this.held.push(gKey, m.key);
    const mesh = new Mesh(geometry, m.material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  setPosition(x: number, z: number): void {
    this.group.position.set(x, 0, z);
  }

  setFacing(rad: number): void {
    this.group.rotation.y = rad;
  }

  /** Điểm ngực (thế giới) làm đích tia che khuất. */
  chestPoint(out: { x: number; y: number; z: number }): void {
    out.x = this.group.position.x;
    out.y = 1.0;
    out.z = this.group.position.z;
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
