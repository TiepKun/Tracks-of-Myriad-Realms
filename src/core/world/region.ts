import type { RegionId } from '../ids';

// Hợp đồng: docs/ARCHITECTURE.md mục 8. Không đổi tên trường.
// Tọa độ: mét, mặt phẳng XZ, gốc ở góc vùng (0..size.w, 0..size.d). facing tính bằng radian.
export type Collider =
  | { kind: 'box'; x: number; z: number; w: number; d: number; rot?: number; openWhenFlag?: string; ledgeId?: string }
  | { kind: 'circle'; x: number; z: number; r: number; openWhenFlag?: string; ledgeId?: string };
// `openWhenFlag` (T-058): vật cản có điều kiện, chặn khi thiếu cờ này và không chặn khi đã có (hai chiều).

/**
 * T-128. Gờ đá: khối cao `h` so với mặt đất. Chặn đi (collider có `ledgeId`) tới khi có cờ `flag`; lúc đó mặt gờ và các bậc
 * (`steps`, từ thấp lên cao) là chỗ đứng được ở độ cao tương ứng. Hộp chữ nhật không xoay, tâm (x, z).
 */
export interface LedgeStep { x: number; z: number; w: number; d: number; h: number }
export interface Ledge {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  flag: string;
  steps: LedgeStep[];
}

/** `brazier` (T-137): Đài Lửa Tinh trong hang (M6 §4), chỉ đặt ở phòng có `RoomDef.brazier`. */
export type InteractableKind =
  | 'clue' | 'encounter' | 'gate' | 'npc' | 'care-bench' | 'trace-shrine' | 'field-obstacle' | 'observatory' | 'brazier';

export interface Interactable {
  id: string;
  kind: InteractableKind;
  x: number;
  z: number;
  radius: number;
  requiresFlags?: string[];
  /** Với chướng ngại dựng bậc: gờ đá mà nó mở. Cờ đặt khi mở lấy từ `Ledge.flag` của gờ này (T-130 G2). */
  opensLedge?: string;
  /** Chỉ dùng được khi nhân vật đứng trên gờ đá này (id trong `ledges`, T-130 N1). */
  onLedge?: string;
  /** Với `field-obstacle` và `observatory`: khả năng ngoài trận mở được chướng ngại (khớp `SpeciesDef.fieldAbilityId`). */
  abilityId?: string;
}

export interface RegionLink {
  gateId: string;
  toRegion: RegionId;
  toSpawn: string;
  requiresFlags?: string[];
}

export interface RegionDef {
  id: RegionId;
  continentId: string;
  worldId: string;
  name: string;
  size: { w: number; d: number };
  spawns: Record<string, { x: number; z: number; facing: number }>;
  colliders: Collider[];
  interactables: Interactable[];
  links: RegionLink[];
  /** Gờ đá có bậc dựng được (T-128). Bỏ qua = không có. */
  ledges?: Ledge[];
  props: Array<{ modelId: string; x: number; z: number; rot?: number; scale?: number }>;
}
