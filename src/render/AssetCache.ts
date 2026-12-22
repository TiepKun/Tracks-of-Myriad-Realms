import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  ConeGeometry,
  DataTexture,
  Material,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  RedFormat,
  SphereGeometry,
} from 'three';

/** Bậc sáng của bóng chia bậc (T-101): thấp nhất trong bóng, cao nhất hướng thẳng ánh sáng. */
export const TOON_STEPS = [0.5, 0.72, 0.86, 1];

// Một gradient dùng chung cho mọi vật liệu toon; sống suốt phiên nên không đi qua đếm tham chiếu của cache.
let toonGradient: DataTexture | null = null;
function gradientMap(): DataTexture {
  if (!toonGradient) {
    const data = new Uint8Array(TOON_STEPS.map((v) => Math.round(v * 255)));
    const t = new DataTexture(data, data.length, 1, RedFormat);
    t.minFilter = t.magFilter = NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    toonGradient = t;
  }
  return toonGradient;
}

type Disposable = { dispose(): void };

interface Entry {
  item: Disposable;
  refs: number;
}

// Cache geometry/material theo khóa, đếm tham chiếu. Về 0 thì dispose (ARCHITECTURE mục 9).
export class AssetCache {
  private readonly entries = new Map<string, Entry>();

  acquire<T extends Disposable>(key: string, create: () => T): T {
    const found = this.entries.get(key);
    if (found) {
      found.refs += 1;
      return found.item as T;
    }
    const item = create();
    this.entries.set(key, { item, refs: 1 });
    return item;
  }

  release(key: string): void {
    const e = this.entries.get(key);
    if (!e) return;
    e.refs -= 1;
    if (e.refs <= 0) {
      e.item.dispose();
      this.entries.delete(key);
    }
  }

  box(w: number, h: number, d: number): { key: string; geometry: BufferGeometry } {
    const key = `box:${w}:${h}:${d}`;
    return { key, geometry: this.acquire(key, () => new BoxGeometry(w, h, d)) };
  }
  cylinder(rTop: number, rBottom: number, h: number, seg = 12): { key: string; geometry: BufferGeometry } {
    const key = `cyl:${rTop}:${rBottom}:${h}:${seg}`;
    return { key, geometry: this.acquire(key, () => new CylinderGeometry(rTop, rBottom, h, seg)) };
  }
  cone(r: number, h: number, seg = 12): { key: string; geometry: BufferGeometry } {
    const key = `cone:${r}:${h}:${seg}`;
    return { key, geometry: this.acquire(key, () => new ConeGeometry(r, h, seg)) };
  }
  sphere(r: number): { key: string; geometry: BufferGeometry } {
    const key = `sph:${r}`;
    return { key, geometry: this.acquire(key, () => new SphereGeometry(r, 12, 8)) };
  }
  toon(color: number): { key: string; material: Material } {
    const key = `mat:${color.toString(16)}`;
    return { key, material: this.acquire(key, () => new MeshToonMaterial({ color, gradientMap: gradientMap() })) };
  }

  /** Vật liệu toon lấy màu từ thuộc tính `color` của đỉnh (T-110: mọi mô hình low-poly ghép sẵn màu bảng). */
  toonVertex(): { key: string; material: Material } {
    const key = 'mat:toon-vc';
    return { key, material: this.acquire(key, () => new MeshToonMaterial({ vertexColors: true, gradientMap: gradientMap() })) };
  }

  /** T-138. Vật liệu viền sáng (mặt sau, không đổ sáng) cho mô hình địch. */
  rim(color: number): { key: string; material: Material } {
    const key = `rim:${color.toString(16)}`;
    return { key, material: this.acquire(key, () => new MeshBasicMaterial({ color, side: BackSide })) };
  }

  /** Geometry dựng sẵn theo khóa (tính một lần, dispose khi hết tham chiếu). */
  built(key: string, create: () => BufferGeometry): { key: string; geometry: BufferGeometry } {
    return { key, geometry: this.acquire(key, create) };
  }

  /** Vật liệu trong suốt, không đổ sáng (hạt, dải mưa). */
  glow(color: number, opacity: number): { key: string; material: Material } {
    const key = `glow:${color.toString(16)}:${opacity}`;
    return {
      key,
      material: this.acquire(key, () => new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })),
    };
  }

  stats(): { entries: number; refs: number } {
    let refs = 0;
    for (const e of this.entries.values()) refs += e.refs;
    return { entries: this.entries.size, refs };
  }
}
