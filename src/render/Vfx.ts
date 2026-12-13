import { Mesh, MeshBasicMaterial, NearestFilter, PlaneGeometry, SRGBColorSpace, TextureLoader, Group, Vector3 } from 'three';
import type { Camera, Texture } from 'three';
import { getOwn } from '../core/util/record';
import { AssetCache } from './AssetCache';
import { FRAME_TEXELS, VFX, totalMs, vfxFrame } from './vfx-defs';
import type { VfxDef } from './vfx-defs';
import { isStill } from './still';
import cheUrl from '../assets/vfx/che-mua.png';
import chiUrl from '../assets/vfx/chi-cong.png';
import thuanUrl from '../assets/vfx/thuan-hoa.png';
import dtNamUrl from '../assets/vfx/danh-thuong-nam-o.png';
import knNamUrl from '../assets/vfx/ky-nang-nam-o.png';
import dtBoUrl from '../assets/vfx/danh-thuong-bo-den.png';
import knBoUrl from '../assets/vfx/ky-nang-bo-den.png';
import dtCuUrl from '../assets/vfx/danh-thuong-cu.png';
import knCuUrl from '../assets/vfx/ky-nang-cu.png';
import voXoanUrl from '../assets/vfx/vo-xoan.png';
import dungBacUrl from '../assets/vfx/dung-bac-oc.png';

// T-112. Hiệu ứng chiêu: billboard sprite trong cảnh, lọc nearest, đi qua PixelPass. Chạy theo thời gian thật (dt),
// không phụ thuộc FPS. Mỗi lần phát: một quad hướng về camera, một bản Texture (chung ảnh nguồn) với offset theo khung.
// Không ghi độ sâu và không thử độ sâu: hiệu ứng vẽ lớp trên pet, và không thành viền ở hậu kỳ.

const URLS: Readonly<Record<string, string>> = {
  'che-mua': cheUrl,
  'chi-cong': chiUrl,
  'thuan-hoa': thuanUrl,
  'danh-thuong-nam-o': dtNamUrl,
  'ky-nang-nam-o': knNamUrl,
  'danh-thuong-bo-den': dtBoUrl,
  'ky-nang-bo-den': knBoUrl,
  'danh-thuong-cu': dtCuUrl,
  'ky-nang-cu': knCuUrl,
  'vo-xoan': voXoanUrl,
  'dung-bac-oc': dungBacUrl,
};

export type TextureFactory = (id: string) => Texture;

const defaultFactory: TextureFactory = (id) => {
  const t = new TextureLoader().load(URLS[id] as string);
  t.colorSpace = SRGBColorSpace;
  t.magFilter = t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  return t;
};

interface Play {
  def: VfxDef;
  mesh: Mesh;
  map: Texture;
  material: MeshBasicMaterial;
  /** Mốc thế giới của anchor. */
  at: Vector3;
  /** ms đã chạy; âm là còn chờ (trễ). */
  t: number;
}

const PLANE_KEY = 'vfx:plane';
const R = new Vector3();
const U = new Vector3();
const Z = new Vector3();

export class VfxLayer {
  readonly group = new Group();
  private readonly plays = new Set<Play>();
  private readonly played: string[] = [];
  private readonly preloaded: string[] = [];
  private disposed = false;

  constructor(
    private readonly cache: AssetCache,
    private readonly makeTexture: TextureFactory = defaultFactory,
  ) {
    this.group.name = 'vfx';
  }

  /** Nạp sẵn mọi dải để lần phát đầu không chờ ảnh. */
  preload(): void {
    for (const id of Object.keys(VFX)) {
      this.cache.acquire(`vfx:${id}`, () => this.makeTexture(id));
      this.preloaded.push(id);
    }
  }

  /** Phát dải `id` với anchor tại (x, z) mặt đất, trễ `delaySec`. Trả false nếu không có dải. */
  play(id: string, at: { x: number; z: number }, delaySec = 0): boolean {
    const def = getOwn(VFX, id);
    if (this.disposed || !def) return false;
    const src = this.cache.acquire(`vfx:${id}`, () => this.makeTexture(id));
    const map = src.clone();
    map.needsUpdate = true;
    map.repeat.set(1 / def.frames, 1);
    const material = new MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    const geometry = this.cache.acquire(PLANE_KEY, () => new PlaneGeometry(1, 1));
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = 20;
    mesh.visible = false;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.plays.add({ def, mesh, map, material, at: new Vector3(at.x, def.lift, at.z), t: delaySec > 0 ? -delaySec * 1000 : 0 });
    this.played.push(id);
    if (this.played.length > 40) this.played.shift();
    return true;
  }

  /** `texel`: mét trên mỗi texel của hậu kỳ, để texel sprite trùng texel màn (không méo khi zoom). */
  update(dtSec: number, camera: Camera, texel: number): void {
    if (this.disposed) return;
    camera.matrixWorld.extractBasis(R, U, Z);
    for (const p of [...this.plays]) {
      // Dải lặp là hoạt ảnh nền: tạm dừng ở khung đầu khi e2e bật cờ still. Dải một lần chạy theo sự kiện nên luôn chạy.
      if (!(p.def.loop && isStill())) p.t += dtSec * 1000;
      const f = vfxFrame(p.def, p.t);
      if (f === null && p.t >= 0) {
        this.finish(p);
        continue;
      }
      p.mesh.visible = f !== null;
      if (f === null) continue;
      p.map.offset.x = f / p.def.frames;
      p.mesh.quaternion.copy(camera.quaternion);
      p.mesh.scale.setScalar(FRAME_TEXELS * texel);
      const cx = (FRAME_TEXELS / 2 - p.def.anchor.x) * texel;
      const cy = (p.def.anchor.y - FRAME_TEXELS / 2) * texel;
      p.mesh.position.copy(p.at).addScaledVector(R, cx).addScaledVector(U, cy);
    }
  }

  private finish(p: Play): void {
    this.plays.delete(p);
    p.mesh.removeFromParent();
    p.material.dispose();
    p.map.dispose();
    this.cache.release(PLANE_KEY);
    this.cache.release(`vfx:${p.def.id}`);
  }

  /** Kết thúc ngay mọi dải một lần (kể cả đang chờ trễ). Dải lặp giữ nguyên. T-132 (tua sân trận). */
  flush(): void {
    for (const p of [...this.plays]) if (!p.def.loop) this.finish(p);
  }

  active(): number {
    return this.plays.size;
  }

  /** Id các dải đã phát (tối đa 40 gần nhất), cho đầu dò e2e. */
  history(): readonly string[] {
    return this.played;
  }

  /** Thời lượng một dải (ms), 0 nếu không có. */
  static duration(id: string): number {
    const d = getOwn(VFX, id);
    return d ? totalMs(d) : 0;
  }

  dispose(): void {
    if (this.disposed) return;
    for (const p of [...this.plays]) this.finish(p);
    for (const id of this.preloaded) this.cache.release(`vfx:${id}`);
    this.preloaded.length = 0;
    this.disposed = true;
    this.group.removeFromParent();
  }
}
