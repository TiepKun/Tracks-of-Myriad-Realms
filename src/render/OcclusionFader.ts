import { Raycaster, Vector3 } from 'three';
import type { Camera, Material, Mesh, Object3D, OrthographicCamera } from 'three';

export const FADE_OPACITY = 0.35;
export const FADE_SEC = 0.15;

export interface Hit<T> {
  object: T;
  distance: number;
}

/** Thuần: chọn các vật che trong danh sách giao điểm (gần hơn đích, có cờ che). */
export function pickOccluders<T>(hits: Hit<T>[], targetDist: number, isOccluder: (o: T) => boolean): T[] {
  const out: T[] = [];
  for (const h of hits) if (h.distance < targetDist - 0.05 && isOccluder(h.object) && !out.includes(h.object)) out.push(h.object);
  return out;
}

/** Thuần: bước opacity về đích với tốc độ (1-0.35)/0.15 mỗi giây. */
export function stepOpacity(cur: number, target: number, dtSec: number): number {
  const rate = ((1 - FADE_OPACITY) / FADE_SEC) * Math.max(0, dtSec);
  return cur < target ? Math.min(target, cur + rate) : Math.max(target, cur - rate);
}

interface Entry {
  orig: Material | Material[];
  clone: Material | Material[];
  opacity: number;
}

const asArr = (m: Material | Material[]): Material[] => (Array.isArray(m) ? m : [m]);

// Mỗi mesh bị che nhận bản sao material riêng (không làm mờ mọi mesh dùng chung material).
// Khi trở lại 1 thì gắn lại material gốc và dispose bản sao.
export class OcclusionFader {
  private readonly ray = new Raycaster();
  private readonly entries = new Map<Mesh, Entry>();
  private readonly dir = new Vector3();
  private readonly target = new Vector3();
  private readonly origin = new Vector3();
  private readonly toTarget = new Vector3();

  update(camera: Camera, root: Object3D, chest: { x: number; y: number; z: number }, dtSec: number): void {
    this.target.set(chest.x, chest.y, chest.z);
    let origin = camera.position;
    let dist: number;
    if ((camera as OrthographicCamera).isOrthographicCamera) {
      // Camera trực giao: mọi tia song song hướng nhìn. Tia xuất phát từ mặt phẳng camera, thẳng hàng với đích.
      camera.getWorldDirection(this.dir);
      dist = Math.max(0, this.toTarget.copy(this.target).sub(camera.position).dot(this.dir));
      origin = this.origin.copy(this.target).addScaledVector(this.dir, -dist);
    } else {
      this.dir.copy(this.target).sub(origin);
      dist = this.dir.length();
      this.dir.normalize();
    }
    this.ray.set(origin, this.dir);
    this.ray.far = dist;
    const hits = this.ray.intersectObject(root, true) as Hit<Mesh>[];
    const hit = new Set(pickOccluders(hits, dist, (o) => o.userData.occluder === true));

    for (const mesh of hit) {
      if (!this.entries.has(mesh)) {
        const orig = mesh.material;
        const clone = Array.isArray(orig) ? orig.map((m) => m.clone()) : orig.clone();
        for (const m of asArr(clone)) {
          m.transparent = true;
          m.depthWrite = false; // giữ độ sâu của vật phía sau để viền pixel của nhân vật vẫn hiện xuyên vật che
        }
        mesh.material = clone;
        this.entries.set(mesh, { orig, clone, opacity: 1 });
      }
    }
    for (const [mesh, e] of this.entries) {
      e.opacity = stepOpacity(e.opacity, hit.has(mesh) ? FADE_OPACITY : 1, dtSec);
      for (const m of asArr(e.clone)) m.opacity = e.opacity;
      if (e.opacity >= 1 && !hit.has(mesh)) this.restore(mesh, e);
    }
  }

  private restore(mesh: Mesh, e: Entry): void {
    mesh.material = e.orig;
    for (const m of asArr(e.clone)) m.dispose();
    this.entries.delete(mesh);
  }

  /** Gọi trước khi đổi vùng: trả material gốc, dispose bản sao. */
  reset(): void {
    for (const [mesh, e] of [...this.entries]) this.restore(mesh, e);
  }

  activeCount(): number {
    return this.entries.size;
  }
}
