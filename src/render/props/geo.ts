import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  OctahedronGeometry,
  SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// T-110. Dựng mô hình low-poly một mesh một vật liệu: mỗi khối ghép vào một BufferGeometry phẳng (flat normal)
// kèm màu theo đỉnh lấy từ bảng màu. Bóng chia bậc của MeshToonMaterial tự tạo 3 tông sáng, giữa, tối.

export interface Xform {
  x?: number;
  y?: number;
  z?: number;
  /** Xoay quanh Y (rad). */
  ry?: number;
  rx?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

const tmp = new Color();

export class PartBuilder {
  private readonly parts: BufferGeometry[] = [];
  private readonly mat = new Matrix4();
  private readonly rot = new Matrix4();
  private readonly euler = new Euler();

  /** Số khối đã ghép. */
  get count(): number {
    return this.parts.length;
  }

  add(src: BufferGeometry, color: number, t: Xform = {}): this {
    const g = src.index ? src.toNonIndexed() : src.clone();
    g.deleteAttribute('uv');
    this.mat.makeScale(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
    if (t.rx || t.ry || t.rz) {
      this.rot.makeRotationFromEuler(this.euler.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, 'YXZ'));
      this.mat.premultiply(this.rot);
    }
    this.mat.setPosition(t.x ?? 0, t.y ?? 0, t.z ?? 0);
    g.applyMatrix4(this.mat);
    g.computeVertexNormals(); // không có index nên mỗi mặt một pháp tuyến: đúng kiểu low-poly
    tmp.setHex(color);
    const n = g.getAttribute('position').count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      c[i * 3] = tmp.r;
      c[i * 3 + 1] = tmp.g;
      c[i * 3 + 2] = tmp.b;
    }
    g.setAttribute('color', new Float32BufferAttribute(c, 3));
    this.parts.push(g);
    return this;
  }

  box(w: number, h: number, d: number, color: number, t?: Xform): this {
    return this.add(new BoxGeometry(w, h, d), color, t);
  }
  /** Trụ; `y` là tâm. Đáy ở y - h/2. */
  cyl(rTop: number, rBottom: number, h: number, seg: number, color: number, t?: Xform): this {
    return this.add(new CylinderGeometry(rTop, rBottom, h, seg, 1), color, t);
  }
  /** Bán cầu (nửa trên). */
  dome(r: number, seg: number, color: number, t?: Xform): this {
    return this.add(new SphereGeometry(r, seg, Math.max(3, seg >> 1), 0, Math.PI * 2, 0, Math.PI / 2), color, t);
  }
  sphere(r: number, seg: number, color: number, t?: Xform): this {
    return this.add(new SphereGeometry(r, seg, Math.max(3, seg >> 1)), color, t);
  }
  dodeca(r: number, color: number, t?: Xform): this {
    return this.add(new DodecahedronGeometry(r, 0), color, t);
  }
  octa(r: number, color: number, t?: Xform): this {
    return this.add(new OctahedronGeometry(r, 0), color, t);
  }

  build(): BufferGeometry {
    const g = mergeGeometries(this.parts, false);
    for (const p of this.parts) p.dispose();
    this.parts.length = 0;
    if (!g) throw new Error('PartBuilder: không có khối nào để ghép');
    return g;
  }
}
