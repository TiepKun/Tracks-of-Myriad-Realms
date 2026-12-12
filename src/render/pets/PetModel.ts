import { Group, Mesh, SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry, Material } from 'three';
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

/** Mỗi loài trả về hàm pose: phase (rad, chạy theo thời gian thật) và amp (0 = đứng yên hẳn, 1 = đi). */
export interface PetPose {
  (phase: number, amp: number): void;
}

/** Bộ dựng dùng chung: giữ khóa cache để trả lại khi dispose. */
export class PetParts {
  readonly held: string[] = [];
  constructor(
    readonly cache: AssetCache,
    readonly body: Group,
    readonly accents: Group,
  ) {}

  mesh(g: { key: string; geometry: BufferGeometry }, m: { key: string; material: Material }, parent: Group = this.body): Mesh {
    this.held.push(g.key, m.key);
    const mesh = new Mesh(g.geometry, m.material);
    parent.add(mesh);
    return mesh;
  }

  /** Cầu/ellipsoid (r, tỉ lệ), đặt tại (x,y,z). */
  ball(color: number, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, parent?: Group): Mesh {
    const m = this.mesh(this.cache.sphere(r), this.cache.toon(color), parent);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  }

  /** Nửa cầu trên (tán nấm). */
  dome(color: number, r: number, x: number, y: number, z: number, sy = 1, parent?: Group): Mesh {
    const key = `pet:dome:${r}`;
    const geometry = this.cache.acquire(key, () => new SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2));
    const m = this.mesh({ key, geometry }, this.cache.toon(color), parent);
    m.position.set(x, y, z);
    m.scale.y = sy;
    return m;
  }

  cyl(color: number, rTop: number, rBot: number, h: number, x: number, y: number, z: number, seg = 10, parent?: Group): Mesh {
    const m = this.mesh(this.cache.cylinder(rTop, rBot, h, seg), this.cache.toon(color), parent);
    m.position.set(x, y, z);
    return m;
  }

  cone(color: number, r: number, h: number, x: number, y: number, z: number, seg = 8, parent?: Group): Mesh {
    const m = this.mesh(this.cache.cone(r, h, seg), this.cache.toon(color), parent);
    m.position.set(x, y, z);
    return m;
  }

  box(color: number, w: number, h: number, d: number, x: number, y: number, z: number, parent?: Group): Mesh {
    const m = this.mesh(this.cache.box(w, h, d), this.cache.toon(color), parent);
    m.position.set(x, y, z);
    return m;
  }

  /** Thanh mảnh nối hai điểm (râu, chân). Dày khoảng một texel để còn đọc được sau lọc pixel. */
  rod(color: number, a: Vector3, b: Vector3, thick = 0.04, parent?: Group): Mesh {
    const dir = new Vector3().subVectors(b, a);
    const len = dir.length();
    const m = this.mesh(this.cache.cylinder(thick / 2, thick / 2, 1, 5), this.cache.toon(color), parent);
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
