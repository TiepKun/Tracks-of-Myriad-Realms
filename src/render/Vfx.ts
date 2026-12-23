import { Mesh, MeshBasicMaterial, NearestFilter, PlaneGeometry, SRGBColorSpace, TextureLoader, Group, Vector3 } from 'three';
import type { Camera, Texture } from 'three';
import { getOwn } from '../core/util/record';
import { AssetCache } from './AssetCache';
import { FRAME_TEXELS, VFX, totalMs, vfxFrame } from './vfx-defs';
import type { VfxDef } from './vfx-defs';
import { isStill } from './still';

// T-112. Hiệu ứng chiêu: billboard sprite trong cảnh, lọc nearest, đi qua PixelPass. Chạy theo thời gian thật (dt),
// không phụ thuộc FPS. Mỗi lần phát: một quad hướng về camera, một bản Texture (chung ảnh nguồn) với offset theo khung.
// Không ghi độ sâu và không thử độ sâu: hiệu ứng vẽ lớp trên pet, và không thành viền ở hậu kỳ.

// T-138: mọi dải trong src/assets/vfx/*.png, id = tên tệp (thêm dải mới không phải sửa mã).
const URLS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/vfx/*.png', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.replace(/^.*\//, '').replace(/\.png$/, ''), url]),
);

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
  /** Khóa giữ: hết khung thì ở lại khung cuối cho tới `stopHeld(key)` (Ô Gai còn hiệu lực). */
  hold?: string;
  /** Khung đứng lại khi giữ (mặc định khung cuối). */
  holdFrame?: number;
}

export interface PlayOpts {
  /** Ghi đè độ nâng của dải (mét), ví dụ boss to hơn pet. */
  lift?: number;
  hold?: string;
  /** Khung đứng lại khi giữ; dải giữ mà khung cuối cao che pet (Ô Gai) thì chọn khung thấp sát nền. */
  holdFrame?: number;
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

  /** Nạp sẵn mọi dải chung (không kể nhóm theo vùng) để lần phát đầu không chờ ảnh. */
  preload(): void {
    for (const [id, d] of Object.entries(VFX)) if (!d.group) this.keep(id);
  }

  /** T-138. Nạp sẵn dải của một nhóm theo vùng (trận hang); gọi nhiều lần không nạp lại. */
  preloadGroup(group: 'hang'): void {
    for (const [id, d] of Object.entries(VFX)) if (d.group === group) this.keep(id);
  }

  private keep(id: string): void {
    if (this.preloaded.includes(id)) return;
    this.cache.acquire(`vfx:${id}`, () => this.makeTexture(id));
    this.preloaded.push(id);
  }

  /** Phát dải `id` với anchor tại (x, z) mặt đất, trễ `delaySec`. Trả false nếu không có dải. */
  play(id: string, at: { x: number; z: number }, delaySec = 0, opts: PlayOpts = {}): boolean {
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
    this.plays.add({ def, mesh, map, material, at: new Vector3(at.x, opts.lift ?? def.lift, at.z), t: delaySec > 0 ? -delaySec * 1000 : 0, hold: opts.hold, holdFrame: opts.holdFrame });
    this.played.push(id);
    if (this.played.length > 40) this.played.shift();
    return true;
  }

  /** `texel`: mét trên mỗi texel của hậu kỳ, để texel sprite trùng texel màn (không méo khi zoom). */
  update(dtSec: number, camera: Camera, screenTexel: number, scale = 1): void {

    if (this.disposed) return;
    camera.matrixWorld.extractBasis(R, U, Z);
    for (const p of [...this.plays]) {
      // Dải lặp là hoạt ảnh nền: tạm dừng ở khung đầu khi e2e bật cờ still. Dải một lần chạy theo sự kiện nên luôn chạy.
      if (!(p.def.loop && isStill())) p.t += dtSec * 1000;
      let f = vfxFrame(p.def, p.t);
      if (f === null && p.t >= 0 && p.hold !== undefined) f = p.def.frames - 1; // giữ khung cuối
      if (f !== null && p.hold !== undefined && p.holdFrame !== undefined) f = Math.min(f, p.holdFrame); // khung thấp: không bao giờ cao hơn khung này
      if (f === null && p.t >= 0) {
        this.finish(p);
        continue;
      }
      p.mesh.visible = f !== null;
      if (f === null) continue;
      const texel = screenTexel * (p.hold === undefined ? scale : 1); // dải giữ (Ô Gai) không phóng để không che pet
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

  /** Kết thúc ngay mọi dải một lần (kể cả đang chờ trễ). Dải lặp giữ nguyên; dải giữ nhảy tới khung cuối. T-132 (tua sân trận). */
  flush(): void {
    for (const p of [...this.plays]) {
      if (p.hold !== undefined) p.t = Math.max(p.t, totalMs(p.def));
      else if (!p.def.loop) this.finish(p);
    }
  }

  /** T-138. Gỡ dải giữ theo khóa (Ô Gai hết hạn hoặc hết trận). */
  stopHeld(key: string): void {
    for (const p of [...this.plays]) if (p.hold === key) this.finish(p);
  }

  /** Các khóa dải giữ đang sống. */
  heldKeys(): string[] {
    return [...this.plays].map((p) => p.hold).filter((k): k is string => k !== undefined);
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
