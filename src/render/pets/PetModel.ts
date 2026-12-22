import { BufferAttribute, Float32BufferAttribute, Group, Matrix4, Mesh, SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry, Material, MeshToonMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AssetCache } from '../AssetCache';

// T-111. Mô hình pet low-poly dựng từ khối nguyên thủy, màu lấy từ palette-a (T-102) và sheet T-103 B.
// Chỉ hiển thị. Hướng: mặt ở +z cục bộ. Cấu trúc:
//   group (vị trí) > bob (nhún, không xoay) > body (xoay theo hướng, lắc)
// `bob` giữ các nhấn sáng cố định theo màn hình (trên-trái = -x thế giới ở camera yaw 45°).

export const PAL = {
  outline: 0x3a2a3f,
  coral: 0xf66159,
  coralLight: 0xff9480,
  coralDark: 0xc74154,
  cream: 0xfff6d7,
  white: 0xfffaee,
  blush: 0xf0aa87,
  rain: 0x83cded,
  yellow: 0xffe465,
  gold: 0xf9c353,
  sand: 0xffe09b,
  mint: 0xa8e6cf,
  mintDark: 0x51c599,
  mintLight: 0xb6eac3,
  lilac: 0xb79aea,
  violet: 0x886aa5,
  violetDark: 0x764397,
  orange: 0xe58352,
} as const;

/** T-152. Mẫu nhịp: dáng (idle/đi/chạy), khung hiện tại và biên độ 0..1 (lúc vào/ra bước). */
export interface GaitSample {
  gait: 'idle' | 'di' | 'chay';
  frame: number;
  amp: number;
}

/**
 * Mỗi loài/bộ trả về hàm pose theo khung nhịp T-150/T-151 C. `null` hoặc amp = 0 PHẢI về đúng tư thế nghỉ
 * (giữ khóa pixel khi đứng yên).
 */
export interface PetPose {
  (s: GaitSample | null): void;
  armor?: (n: number | null) => void;
  /** T-124. Các chi/đơn vị (nhóm đã gộp mesh) mà khung chuyển động được xoay/dịch/co. Tên: armR, armL, shell, ant0, ant1. */
  units?: Record<string, Group>;
}

/** Gắn danh sách chi vào hàm pose. */
export function withUnits(pose: PetPose, units: Record<string, Group>): PetPose {
  pose.units = units;
  return pose;
}

/** Bộ dựng dùng chung: giữ khóa cache để trả lại khi dispose. */
export class PetParts {
  readonly held: string[] = [];
  /** T-138. Đổi màu mọi khối dựng sau đó (biến thể Nhiễm Gai); null = giữ màu gốc. */
  tint: ((color: number) => number) | null = null;
  /** Khóa cache của từng mesh đang sống, để trả lại khi mesh bị ghép. */
  private readonly keysOf = new Map<Mesh, [string, string]>();
  /** Geometry ghép do chính bộ dựng sở hữu (không qua cache): dispose khi `releaseAll`. */
  private readonly owned: BufferGeometry[] = [];
  constructor(
    readonly cache: AssetCache,
    readonly body: Group,
    readonly accents: Group,
  ) {}

  /** Màu sau khi áp bảng đổi màu của biến thể. */
  private col(color: number): number {
    return this.tint ? this.tint(color) : color;
  }

  /**
   * T-138. Viền sáng kiểu inverted hull (T-093 B: địch không chìm nền tối): với mỗi mesh đã gộp trực tiếp trong `body`/`accents`
   * thêm một bản đẩy ra theo pháp tuyến `offset` mét, vẽ mặt sau màu `color`. Dùng chung geometry gốc đã đẩy (do bộ dựng sở hữu).
   * Gọi sau `mergeUnits`. Thêm một lượt vẽ mỗi mesh có viền. Không đổ bóng, không nháy trắng (userData.rim).
   */
  rimShell(color: number, offset = 0.04): void {
    const mat = this.cache.rim(color);
    this.held.push(mat.key);
    for (const parent of [this.body, this.accents]) {
      for (const m of [...parent.children]) {
        const src = m as Mesh;
        const vc = (src.material as MeshToonMaterial | undefined)?.vertexColors;
        if (!src.isMesh || !vc || src.userData['rim']) continue;
        const g = src.geometry.clone();
        g.deleteAttribute('color');
        const pos = g.getAttribute('position') as BufferAttribute;
        const nor = g.getAttribute('normal') as BufferAttribute;
        for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * offset, pos.getY(i) + nor.getY(i) * offset, pos.getZ(i) + nor.getZ(i) * offset);
        pos.needsUpdate = true;
        this.owned.push(g);
        const rim = new Mesh(g, mat.material);
        rim.userData['rim'] = true;
        rim.position.copy(src.position);
        rim.quaternion.copy(src.quaternion);
        rim.scale.copy(src.scale);
        rim.renderOrder = src.renderOrder;
        src.parent?.add(rim);
      }
    }
  }

  mesh(g: { key: string; geometry: BufferGeometry }, m: { key: string; material: Material }, parent: Group = this.body): Mesh {
    this.held.push(g.key, m.key);
    const mesh = new Mesh(g.geometry, m.material);
    this.keysOf.set(mesh, [g.key, m.key]);
    parent.add(mesh);
    return mesh;
  }

  /**
   * Giảm số lượt vẽ: gộp mọi mesh của từng đơn vị hoạt ảnh (và phần còn lại của `body`/`accents`) thành MỘT mesh màu theo đỉnh.
   * `units` là các nhóm được pose di chuyển (chân, tay, vỏ...); chỉ gọi ở tư thế nghỉ, sau khi dựng xong và trước khi dùng pose.
   * Vật liệu trong suốt (quầng sáng) giữ nguyên. Pháp tuyến giữ như cũ nên hình không đổi, chỉ ít lượt vẽ hơn (T-118).
   */
  mergeUnits(units: Group[]): void {
    const isUnit = new Set<Group>([this.accents, this.body, ...units]);
    const buckets = new Map<Group, Mesh[]>();
    this.accents.updateWorldMatrix(true, true);
    this.accents.traverse((o) => {
      const m = o as Mesh;
      const mat = m.material as MeshToonMaterial | undefined;
      if (!m.isMesh || !mat || mat.transparent || !mat.color || !this.keysOf.has(m)) return;
      let u: Group | null = m.parent as Group | null;
      while (u && !isUnit.has(u)) u = u.parent as Group | null;
      if (!u) return;
      const list = buckets.get(u) ?? [];
      list.push(m);
      buckets.set(u, list);
    });
    const inv = new Matrix4();
    for (const [unit, meshes] of buckets) {
      if (meshes.length < 2) continue;
      inv.copy(unit.matrixWorld).invert();
      const parts = meshes.map((m) => {
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        g.deleteAttribute('uv');
        g.applyMatrix4(new Matrix4().multiplyMatrices(inv, m.matrixWorld)); // cả pháp tuyến
        const c = (m.material as MeshToonMaterial).color;
        const n = g.getAttribute('position').count;
        const rgb = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          rgb[i * 3] = c.r;
          rgb[i * 3 + 1] = c.g;
          rgb[i * 3 + 2] = c.b;
        }
        g.setAttribute('color', new Float32BufferAttribute(rgb, 3));
        return g;
      });
      const merged = mergeGeometries(parts);
      for (const g of parts) g.dispose();
      if (!merged) continue;
      for (const m of meshes) {
        const keys = this.keysOf.get(m);
        if (keys) {
          for (const k of keys) {
            this.cache.release(k);
            const at = this.held.indexOf(k);
            if (at >= 0) this.held.splice(at, 1);
          }
          this.keysOf.delete(m);
        }
        m.removeFromParent();
      }
      const mat = this.cache.toonVertex();
      this.held.push(mat.key);
      this.owned.push(merged);
      unit.add(new Mesh(merged, mat.material));
    }
  }

  /** Trả mọi tham chiếu cache và dispose geometry ghép. Gọi một lần khi gỡ mô hình. */
  releaseAll(): void {
    for (const k of this.held) this.cache.release(k);
    this.held.length = 0;
    this.keysOf.clear();
    for (const g of this.owned) g.dispose();
    this.owned.length = 0;
  }

  /** Cầu/ellipsoid (r, tỉ lệ), đặt tại (x,y,z). */
  ball(color: number, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, parent?: Group): Mesh {
    const m = this.mesh(this.cache.sphere(r), this.cache.toon(this.col(color)), parent);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  }

  /** Nửa cầu trên (tán nấm). */
  dome(color: number, r: number, x: number, y: number, z: number, sy = 1, parent?: Group): Mesh {
    const key = `pet:dome:${r}`;
    const geometry = this.cache.acquire(key, () => new SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2));
    const m = this.mesh({ key, geometry }, this.cache.toon(this.col(color)), parent);
    m.position.set(x, y, z);
    m.scale.y = sy;
    return m;
  }

  cyl(color: number, rTop: number, rBot: number, h: number, x: number, y: number, z: number, seg = 10, parent?: Group): Mesh {
    const m = this.mesh(this.cache.cylinder(rTop, rBot, h, seg), this.cache.toon(this.col(color)), parent);
    m.position.set(x, y, z);
    return m;
  }

  cone(color: number, r: number, h: number, x: number, y: number, z: number, seg = 8, parent?: Group): Mesh {
    const m = this.mesh(this.cache.cone(r, h, seg), this.cache.toon(this.col(color)), parent);
    m.position.set(x, y, z);
    return m;
  }

  box(color: number, w: number, h: number, d: number, x: number, y: number, z: number, parent?: Group): Mesh {
    const m = this.mesh(this.cache.box(w, h, d), this.cache.toon(this.col(color)), parent);
    m.position.set(x, y, z);
    return m;
  }

  /** Thanh mảnh nối hai điểm (râu, chân). Dày khoảng một texel để còn đọc được sau lọc pixel. */
  rod(color: number, a: Vector3, b: Vector3, thick = 0.04, parent?: Group): Mesh {
    const dir = new Vector3().subVectors(b, a);
    const len = dir.length();
    const m = this.mesh(this.cache.cylinder(thick / 2, thick / 2, 1, 5), this.cache.toon(this.col(color)), parent);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.scale.y = len;
    m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize());
    return m;
  }

  /** Quầng/đèn phát sáng, không đổ sáng. */
  glow(color: number, opacity: number, r: number, x: number, y: number, z: number): Mesh {
    const m = this.mesh(this.cache.sphere(r), this.cache.glow(color, opacity));
    m.position.set(x, y, z);
    return m;
  }

  /** Mắt chấm tối. */
  eye(x: number, y: number, z: number, r = 0.035, parent?: Group): Mesh {
    return this.ball(PAL.outline, r, x, y, z, 1, 1, 1, parent);
  }
}
