import { CLUE_REWARDS } from '../core/data/rewards';
import { REGIONS } from '../core/data/regions';
import { SPECIES } from '../core/data/species';
import { FLAG_D03 } from '../core/data/npcs';
import { ABILITY_FLAGS } from '../core/state/field';
import type { GameCommand, PersistentState, PetInstance, TraceState } from '../core/state/types';
import { clueView, huntClueByAnchor } from '../core/state/trace-clues';
import { groundHeight } from '../core/world/ground';
import { getOwn } from '../core/util/record';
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
  'ria-luong-mua': 'Rìa luồng mưa',
  'dai-quan-sat': 'Đài Quan Sát',
  'go-da': 'Gờ đá cao. Ốc Bậc Thang có thể dựng bậc.',
};
/** Nhãn khi chướng ngại đã mở (khác nhãn mời dùng khả năng). */
const DONE_LABELS: Record<string, string> = { 'go-da': 'Gờ Đá (bậc đã dựng)' };
const ABILITY_VERB: Record<string, string> = { 'che-mua': 'Che Mưa', 'chi-cong': 'Chỉ Cổng', 'dung-bac': 'Dựng Bậc' };

/** Phần trạng thái bền mà gợi ý và lệnh chướng ngại cần đọc. */
export interface FieldCtx {
  flags: readonly string[];
  pets: readonly PetInstance[];
  followerUid: PersistentState['followerUid'];
  followerVisible: boolean;
  /** Dấu vết (T-079): quyết định manh mối của cuộc săn hiện hay ẩn. */
  traces?: readonly TraceState[];
}

type FieldAction = { kind: 'use'; verb: string } | { kind: 'call'; uid: string; name: string };

/** Việc E làm được ở chướng ngại: dùng khả năng, gọi pet đi theo, hoặc không có gì (chỉ hiện tên). */
function fieldAction(i: Interactable, ctx: FieldCtx | undefined): FieldAction | null {
  const ability = i.abilityId;
  if (!ctx || ability === undefined) return null;
  const flag = getOwn(ABILITY_FLAGS, ability);
  if (flag === undefined || ctx.flags.includes(flag) || !ctx.flags.includes(FLAG_D03)) return null;
  const fits = (uid: string): boolean => {
    const pet = ctx.pets.find((x) => x.uid === uid && !x.isLoan);
    return !!pet && getOwn(SPECIES, pet.speciesId)?.fieldAbilityId === ability;
  };
  if (ctx.followerUid !== null && ctx.followerVisible && fits(ctx.followerUid)) {
    return { kind: 'use', verb: getOwn(ABILITY_VERB, ability) ?? 'Dùng khả năng' };
  }
  const pet = ctx.pets.find((x) => fits(x.uid));
  if (!pet) return null;
  return { kind: 'call', uid: pet.uid, name: getOwn(SPECIES, pet.speciesId)?.name ?? 'pet' };
}

function hintFor(region: RegionDef, i: Interactable, claimed: readonly string[], ctx?: FieldCtx): string {
  switch (i.kind) {
    case 'clue': {
      if (i.id === 'hat-tren-go') return claimed.includes('go-da-hat-mua') ? 'E · Xem lại dấu' : 'E · Nhặt Hạt Mưa';
      if (huntClueByAnchor(i.id)) return clueView(ctx?.traces ?? [], i.id) === 'da-xem' ? 'E · Xem lại manh mối' : 'E · Xem manh mối';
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
    case 'care-bench':
      return 'E · Bàn chăm pet';
    case 'trace-shrine':
      return 'E · Dò vết';
    case 'field-obstacle':
    case 'observatory': {
      const a = fieldAction(i, ctx);
      if (a) return a.kind === 'use' ? `E · ${a.verb}` : `E · Gọi ${a.name}`;
      const done = ctx !== undefined && i.abilityId !== undefined && ctx.flags.includes(getOwn(ABILITY_FLAGS, i.abilityId) ?? '');
      return (done ? DONE_LABELS[i.id] : undefined) ?? LABELS[i.id] ?? i.id;
    }
    default:
      // Chưa có hành động (T-019 trở đi): chỉ hiện tên, không mời bấm E.
      return LABELS[i.id] ?? i.id;
  }
}

/** Vật gắn gờ đá (`onLedge`) chỉ dùng được khi nhân vật đứng trên mặt gờ (T-130 N1). Vật khác luôn đúng. */
export function standingOk(region: RegionDef, i: Interactable, pos: { x: number; z: number }, flags: readonly string[]): boolean {
  if (i.onLedge === undefined) return true;
  const ledge = (region.ledges ?? []).find((l) => l.id === i.onLedge);
  return !!ledge && groundHeight(region, pos.x, pos.z, flags) >= ledge.h - 1e-6;
}

/** Interactable gần nhất trong khoảng `radius + reach` (mét) quanh `pos`, kèm nhãn gợi ý. */
export function findInteractable(
  region: RegionDef,
  pos: { x: number; z: number },
  claimedRewardIds: readonly string[] = [],
  reach = 2.5,
  ctx?: FieldCtx,
): Found | null {
  let best: Found | null = null;
  for (const i of region.interactables) {
    // Manh mối của dấu vết chỉ hiện khi đang theo dấu mờ chứa nó (T-079).
    if (i.kind === 'clue' && huntClueByAnchor(i.id) && clueView(ctx?.traces ?? [], i.id) === 'an') continue;
    // Vật chỉ hiện khi đã có cờ (phần thưởng trên gờ đá, T-128): chưa có cờ thì không gợi ý.
    if (i.kind === 'clue' && ctx && i.requiresFlags?.some((f) => !ctx.flags.includes(f))) continue;
    if (!standingOk(region, i, pos, ctx?.flags ?? [])) continue;
    const dist = Math.hypot(i.x - pos.x, i.z - pos.z);
    if (dist > i.radius + reach) continue;
    if (!best || dist < best.dist) best = { interactable: i, hint: hintFor(region, i, claimedRewardIds, ctx), dist };
  }
  return best;
}

/** Lệnh cho interactable; null với loại chưa có hành động (T-019 trở đi). */
export function commandFor(i: Interactable, ctx?: FieldCtx, at?: { region: RegionDef; pos: { x: number; z: number } }): GameCommand | null {
  if (at && !standingOk(at.region, i, at.pos, ctx?.flags ?? [])) return null;
  if (i.kind === 'clue') {
    const ref = huntClueByAnchor(i.id);
    if (ref) return { kind: 'InspectTraceClue', clueId: ref.clueId };
  }
  if (i.kind === 'clue') return { kind: 'InspectClue', clueId: i.id };
  if (i.kind === 'gate') return { kind: 'UseGate', gateId: i.id };
  if (i.kind === 'npc') return { kind: 'TalkToNpc', npcId: i.id };
  if (i.kind === 'field-obstacle' || i.kind === 'observatory') {
    const a = fieldAction(i, ctx);
    if (!a) return null;
    return a.kind === 'use' ? { kind: 'UseFieldAbility', obstacleId: i.id } : { kind: 'SetFollower', uid: a.uid };
  }
  return null;
}
