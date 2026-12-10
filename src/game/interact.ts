import { CLUE_REWARDS } from '../core/data/rewards';
import { REGIONS } from '../core/data/regions';
import type { GameCommand } from '../core/state/types';
import type { Interactable, RegionDef } from '../core/world/region';

export interface Found {
  interactable: Interactable;
  hint: string;
  dist: number;
}

const LABELS: Record<string, string> = {
  diep: 'Diệp',
  'ban-cham-pet': 'Bàn Chăm Pet',
  'dai-do-vet': 'Đài Dò Vết',
};

function hintFor(region: RegionDef, i: Interactable, claimed: readonly string[]): string {
  switch (i.kind) {
    case 'clue': {
      const rid = CLUE_REWARDS[i.id];
      return rid !== undefined && claimed.includes(rid) ? 'E · Xem lại dấu' : 'E · Xem dấu';
    }
    case 'gate': {
      const link = region.links.find((l) => l.gateId === i.id);
      const dest = link ? REGIONS[link.toRegion] : undefined;
      return dest ? `E · Đi tới ${dest.name}` : 'E · Đi qua cổng';
    }
    case 'encounter':
      return 'E · Tiếp cận';
    case 'npc':
      return 'E · Nói chuyện';
    default:
      // Chưa có hành động (T-019 trở đi): chỉ hiện tên, không mời bấm E.
      return LABELS[i.id] ?? i.id;
  }
}

/** Interactable gần nhất trong khoảng `radius + reach` (mét) quanh `pos`, kèm nhãn gợi ý. */
export function findInteractable(
  region: RegionDef,
  pos: { x: number; z: number },
  claimedRewardIds: readonly string[] = [],
  reach = 2.5,
): Found | null {
  let best: Found | null = null;
  for (const i of region.interactables) {
    const dist = Math.hypot(i.x - pos.x, i.z - pos.z);
    if (dist > i.radius + reach) continue;
    if (!best || dist < best.dist) best = { interactable: i, hint: hintFor(region, i, claimedRewardIds), dist };
  }
  return best;
}

/** Lệnh cho interactable; null với loại chưa có hành động (T-019 trở đi). */
export function commandFor(i: Interactable): GameCommand | null {
  if (i.kind === 'clue') return { kind: 'InspectClue', clueId: i.id };
  if (i.kind === 'gate') return { kind: 'UseGate', gateId: i.id };
  if (i.kind === 'npc') return { kind: 'TalkToNpc', npcId: i.id };
  return null;
}
