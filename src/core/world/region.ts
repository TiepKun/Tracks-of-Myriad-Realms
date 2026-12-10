import type { RegionId } from '../ids';

// Hợp đồng: docs/ARCHITECTURE.md mục 8. Không đổi tên trường.
// Tọa độ: mét, mặt phẳng XZ, gốc ở góc vùng (0..size.w, 0..size.d). facing tính bằng radian.
export type Collider =
  | { kind: 'box'; x: number; z: number; w: number; d: number; rot?: number }
  | { kind: 'circle'; x: number; z: number; r: number };

export type InteractableKind = 'clue' | 'encounter' | 'gate' | 'npc' | 'care-bench' | 'trace-shrine';

export interface Interactable {
  id: string;
  kind: InteractableKind;
  x: number;
  z: number;
  radius: number;
  requiresFlags?: string[];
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
  props: Array<{ modelId: string; x: number; z: number; rot?: number; scale?: number }>;
}
