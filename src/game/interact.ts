import { DOOR_LOCKED_TEXT, DUNGEONS, GATE_LOCKED_TEXT } from '../core/data/dungeons';
import { ENCOUNTERS } from '../core/data/encounters';
import { CLUE_REWARDS } from '../core/data/rewards';
import { REGIONS } from '../core/data/regions';
import { SPECIES } from '../core/data/species';
import { FLAG_D03 } from '../core/data/npcs';
import { dungeonRegionView, progressOf, roomOf } from '../core/state/dungeon';
import { obstacleFlag } from '../core/state/field';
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
  'go-them-re': 'Gờ đá cao. Ốc Bậc Thang có thể dựng bậc.',
};
/** Nhãn khi chướng ngại đã mở (khác nhãn mời dùng khả năng). */
const DONE_LABELS: Record<string, string> = { 'go-da': 'Gờ Đá (bậc đã dựng)', 'go-them-re': 'Gờ Đá (bậc đã dựng)' };
const ABILITY_VERB: Record<string, string> = { 'che-mua': 'Che Mưa', 'chi-cong': 'Chỉ Cổng', 'dung-bac': 'Dựng Bậc' };

/** Phần trạng thái bền mà gợi ý và lệnh chướng ngại cần đọc. */
export interface FieldCtx {
  flags: readonly string[];
  pets: readonly PetInstance[];
  followerUid: PersistentState['followerUid'];
  followerVisible: boolean;
  /** Dấu vết (T-079): quyết định manh mối của cuộc săn hiện hay ẩn. */
  traces?: readonly TraceState[];
  /** Tiến trình hang (T-137): cửa phòng còn khóa, điểm gặp đã xong, Đài đã thắp. */
  dungeons?: PersistentState['dungeons'];
}

/** Phần hiển thị hang của vùng theo `ctx` (không có ctx thì như hang chưa vào). */
function caveView(region: RegionDef, ctx?: FieldCtx): { lockedGates: string[]; clearedEncounters: string[] } {
  return dungeonRegionView(region, { dungeons: ctx?.dungeons ?? {} }, { dungeons: DUNGEONS, encounters: ENCOUNTERS });
}

type FieldAction = { kind: 'use'; verb: string } | { kind: 'call'; uid: string; name: string };

/** Việc E làm được ở chướng ngại: dùng khả năng, gọi pet đi theo, hoặc không có gì (chỉ hiện tên). */
function fieldAction(i: Interactable, ctx: FieldCtx | undefined, region?: RegionDef): FieldAction | null {
  const ability = i.abilityId;
  if (!ctx || ability === undefined) return null;
  const flag = obstacleFlag(region, i);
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

/** Lời chặn của cổng (Khe Gai chưa có cờ mở, cửa đi tiếp của phòng hang chưa xong), hoặc null nếu đi được. */
function gateBlocked(region: RegionDef, i: Interactable, ctx?: FieldCtx): string | null {
  const locked = getOwn(GATE_LOCKED_TEXT, i.id);
  const link = region.links.find((l) => l.gateId === i.id);
  const needed = [...(i.requiresFlags ?? []), ...(link?.requiresFlags ?? [])];
  if (locked !== undefined && ctx && needed.some((f) => !ctx.flags.includes(f))) return locked;
  if (caveView(region, ctx).lockedGates.includes(i.id)) return DOOR_LOCKED_TEXT;
  return null;
}

function hintFor(region: RegionDef, i: Interactable, claimed: readonly string[], ctx?: FieldCtx): string {
  switch (i.kind) {
    case 'clue': {
      // Phần thưởng trên gờ đá (T-128 Bãi Đá, T-137 Thềm Rễ).
      if (i.onLedge !== undefined) {
        const rid = CLUE_REWARDS[i.id];
        return rid !== undefined && claimed.includes(rid) ? 'E · Xem lại dấu' : 'E · Nhặt Hạt Mưa';
      }
      if (huntClueByAnchor(i.id)) return clueView(ctx?.traces ?? [], i.id) === 'da-xem' ? 'E · Xem lại manh mối' : 'E · Xem manh mối';
      const rid = CLUE_REWARDS[i.id];
      return rid !== undefined && claimed.includes(rid) ? 'E · Xem lại dấu' : 'E · Xem dấu';
    }
    case 'gate': {
      const link = region.links.find((l) => l.gateId === i.id);
      const dest = link ? REGIONS[link.toRegion] : undefined;
      // T-137: Khe Gai chưa mở thì chỉ hiện lời chặn; cửa phòng hang đi tiếp còn khóa thì nhắc phá gai.
      const blocked = gateBlocked(region, i, ctx);
      if (blocked !== null) return blocked;
      const into = dest ? roomOf(dest.id, DUNGEONS) : undefined;
      if (into && !roomOf(region.id, DUNGEONS)) return `E · Vào ${into.dungeon.name}`;
      return dest ? `E · Đi tới ${dest.name}` : 'E · Đi qua cổng';
    }
    case 'brazier': {
      const room = roomOf(region.id, DUNGEONS);
      const lit = !!room && progressOf({ dungeons: ctx?.dungeons ?? {} }, room.dungeon.id).litBraziers.includes(room.room.id);
      return lit ? 'E · Đài Lửa Tinh' : 'E · Thắp Đài Lửa Tinh';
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
      const a = fieldAction(i, ctx, region);
      if (a) return a.kind === 'use' ? `E · ${a.verb}` : `E · Gọi ${a.name}`;
      const done = ctx !== undefined && ctx.flags.includes(obstacleFlag(region, i) ?? '');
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
  const cleared = caveView(region, ctx).clearedEncounters;
  for (const i of region.interactables) {
    // Điểm gặp chặn cửa đã xong (T-137): gai đã tan, không còn gì để tiếp cận.
    if (i.kind === 'encounter' && cleared.includes(i.id)) continue;
    // Manh mối của dấu vết chỉ hiện khi đang theo dấu mờ chứa nó (T-079).
    if (i.kind === 'clue' && huntClueByAnchor(i.id) && clueView(ctx?.traces ?? [], i.id) === 'an') continue;
    // Vật chỉ hiện khi đã có cờ (phần thưởng trên gờ đá, T-128): chưa có cờ thì không gợi ý.
    if (i.kind === 'clue' && ctx && i.requiresFlags?.some((f) => !ctx.flags.includes(f))) continue;
    // NPC chỉ có mặt khi đủ cờ (T-140: Nhạn ở Trạm sau khi được cứu). Không có ctx thì coi như chưa có cờ nào.
    if (i.kind === 'npc' && i.requiresFlags?.some((f) => !(ctx?.flags ?? []).includes(f))) continue;
    if (!standingOk(region, i, pos, ctx?.flags ?? [])) continue;
    const dist = Math.hypot(i.x - pos.x, i.z - pos.z);
    if (dist > i.radius + reach) continue;
    if (!best || dist < best.dist) best = { interactable: i, hint: hintFor(region, i, claimedRewardIds, ctx), dist };
  }
  return best;
}

/**
 * Id điểm gặp của vật neo `anchorId` ở vùng `region` (T-137: trận hang có id khác id vật neo, ví dụ vật
 * `gap-hang-cua-re` của trận `hang-cua-re`). Không tìm thấy thì coi id vật neo là id điểm gặp (các trận M1–M5).
 */
export function encounterIdAt(region: Pick<RegionDef, 'id'>, anchorId: string): string {
  const enc = Object.values(ENCOUNTERS).find((e) => e.regionId === region.id && e.anchorId === anchorId);
  return enc?.id ?? anchorId;
}

/** Lệnh cho interactable; null với loại chưa có hành động (T-019 trở đi). */
export function commandFor(i: Interactable, ctx?: FieldCtx, at?: { region: RegionDef; pos?: { x: number; z: number } }): GameCommand | null {
  if (at?.pos && !standingOk(at.region, i, at.pos, ctx?.flags ?? [])) return null;
  if (i.kind === 'clue') {
    const ref = huntClueByAnchor(i.id);
    if (ref) return { kind: 'InspectTraceClue', clueId: ref.clueId };
  }
  if (i.kind === 'clue') return { kind: 'InspectClue', clueId: i.id };
  if (i.kind === 'gate') {
    // T-137: cổng đang hiện lời chặn (Khe Gai chưa mở, cửa phòng hang còn khóa) thì E không làm gì.
    if (at && gateBlocked(at.region, i, ctx)) return null;
    return { kind: 'UseGate', gateId: i.id };
  }
  if (i.kind === 'npc') return { kind: 'TalkToNpc', npcId: i.id };
  if (i.kind === 'field-obstacle' || i.kind === 'observatory') {
    const a = fieldAction(i, ctx, at?.region);
    if (!a) return null;
    return a.kind === 'use' ? { kind: 'UseFieldAbility', obstacleId: i.id } : { kind: 'SetFollower', uid: a.uid };
  }
  return null;
}
