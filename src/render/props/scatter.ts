import type { RegionDef } from '../../core/world/region';

// T-110. Rải đồ trang trí (cỏ, nấm, đá nhỏ) cố định theo mã vùng: cùng một vùng luôn ra cùng vị trí.

export function hash32(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** mulberry32. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Điểm (x, z) có lọt vào collider (nới thêm `margin` mét) không. */
export function insideCollider(def: RegionDef, x: number, z: number, margin: number): boolean {
  for (const c of def.colliders) {
    if (c.kind === 'circle') {
      if (Math.hypot(x - c.x, z - c.z) < c.r + margin) return true;
    } else {
      const a = -(c.rot ?? 0);
      const dx = x - c.x;
      const dz = z - c.z;
      const lx = dx * Math.cos(a) - dz * Math.sin(a);
      const lz = dx * Math.sin(a) + dz * Math.cos(a);
      if (Math.abs(lx) < c.w / 2 + margin && Math.abs(lz) < c.d / 2 + margin) return true;
    }
  }
  return false;
}

export interface Spot {
  x: number;
  z: number;
  /** 0..1 để chọn xoay, cỡ. */
  r: number;
}

/**
 * Chọn `count` điểm trong vùng, tránh collider, vật tương tác, lối spawn và mép đảo.
 * Có giới hạn số lần thử nên có thể trả ít hơn `count`.
 */
export function scatter(def: RegionDef, salt: string, count: number, opts: { margin?: number; edge?: number } = {}): Spot[] {
  const rand = rng(hash32(`${def.id}:${salt}`));
  const margin = opts.margin ?? 0.6;
  const edge = opts.edge ?? 1.4;
  const out: Spot[] = [];
  for (let tries = 0; tries < count * 30 && out.length < count; tries++) {
    const x = edge + rand() * (def.size.w - 2 * edge);
    const z = edge + rand() * (def.size.d - 2 * edge);
    const r = rand();
    if (insideCollider(def, x, z, margin)) continue;
    if (def.interactables.some((i) => Math.hypot(x - i.x, z - i.z) < i.radius + 0.6)) continue;
    if (Object.values(def.spawns).some((s) => Math.hypot(x - s.x, z - s.z) < 1.5)) continue;
    if (def.props.some((p) => Math.hypot(x - p.x, z - p.z) < 1.8 * (p.scale ?? 1))) continue;
    out.push({ x, z, r });
  }
  return out;
}
