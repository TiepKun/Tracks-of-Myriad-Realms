import type { Ledge, RegionDef } from './region';

// T-128. Độ cao mặt đứng của nhân vật: 0 trên đất; trên gờ đá (đã có cờ bậc) là mặt gờ hoặc bậc. Thuần, chỉ đọc dữ liệu vùng và cờ.
const within = (b: { x: number; z: number; w: number; d: number }, x: number, z: number): boolean =>
  Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2;

function ledgeHeight(l: Ledge, x: number, z: number): number {
  if (within(l, x, z)) return l.h;
  let best = 0;
  for (const s of l.steps) if (within(s, x, z)) best = Math.max(best, s.h);
  return best;
}

export function groundHeight(region: Pick<RegionDef, 'ledges'>, x: number, z: number, flags: readonly string[]): number {
  let h = 0;
  for (const l of region.ledges ?? []) if (flags.includes(l.flag)) h = Math.max(h, ledgeHeight(l, x, z));
  return h;
}
