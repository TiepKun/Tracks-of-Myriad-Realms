import { DUNGEONS, SPAWN_DAI } from '../core/data/dungeons';
import { CHOANG_INTENT_ID, INTENTS } from '../core/data/intents';
import { SKILLS } from '../core/data/skills';
import { SPECIES } from '../core/data/species';
import { AREA_PCT } from '../core/combat/resolve';
import { intentSlots, livingEnemySlots } from '../core/combat/intent';
import { ENCOUNTERS } from '../core/data/encounters';
import { enemyDefsOf } from '../core/data/enemies';
import { elementBeats } from '../core/data/elements';
import type { Element } from '../core/data/types';
import type { BattleEvent, BattleState, EnemyCombatant, Fighter, PetCommand, RoundPlan, Slot } from '../core/combat/types';
import type { PetUid } from '../core/ids';
import { roomOf } from '../core/state/dungeon';
import type { GameEvent } from '../core/state/types';
import type { StageEnemies, StageView } from '../game/stage-view';
export type { StageView, StageSlotView } from '../game/stage-view';

// Phần thuần của màn trận (T-041): dựng RoundPlan từ lựa chọn và đổi BattleEvent thành câu tiếng Việt.
// Không đụng DOM nên test được bằng vitest.

export type Draft = Partial<Record<PetUid, PetCommand>>;
export type DraftResult = { ok: true; draft: Draft } | { ok: false; reason: string };
export type PlanResult = { ok: true; plan: RoundPlan } | { ok: false; reason: string };

export const COMMAND_KINDS = ['danh-thuong', 'ky-nang', 'phong-thu', 'doi-cho'] as const;
export const SLOT_NAMES = ['Trái', 'Giữa', 'Phải'] as const;
export const slotName = (s: number): string => SLOT_NAMES[s] ?? `${s}`;

export function petName(battle: BattleState, uid: PetUid): string {
  const f = battle.fighters[uid];
  return (f && SPECIES[f.speciesId]?.name) || uid;
}
/**
 * T-134. Địch hiển thị: tới T-138 (sân ba địch) màn trận chỉ dựng một địch, là địch còn HP trái nhất
 * (trận một địch: ô giữa); hết địch sống thì địch có mặt trái nhất.
 */
export function leadEnemySlot(battle: BattleState): Slot {
  const alive = livingEnemySlots(battle.enemies)[0];
  if (alive !== undefined) return alive;
  return ([0, 1, 2] as const).find((s) => battle.enemies[s] !== null) ?? 1;
}
export const leadEnemy = (battle: BattleState): EnemyCombatant => battle.enemies[leadEnemySlot(battle)]!;
export const enemyName = (battle: BattleState, slot: Slot = leadEnemySlot(battle)): string => {
  const id = battle.enemies[slot]?.speciesId ?? '';
  return SPECIES[id]?.name ?? id;
};
/** Loài chỉ có dạng hang (không có bản thường): tên không thêm "Nhiễm Gai". */
const HANG_ONLY_SPECIES: ReadonlySet<string> = new Set(['loi-gai', 'me-re-nguoc']);
function foeBaseName(speciesId: string, variant: EnemyCombatant['variant']): string {
  const name = SPECIES[speciesId]?.name ?? speciesId;
  return variant === 'nhiem-gai' && !HANG_ONLY_SPECIES.has(speciesId) ? `${name} Nhiễm Gai` : name;
}
/** T-138. Tên địch kèm biến thể ("Nhiễm Gai"); cùng loài, cùng biến thể ở ô khác thì thêm ô để phân biệt. */
export function foeLabel(battle: BattleState, slot: Slot): string {
  const e = battle.enemies[slot];
  if (!e) return '';
  const base = (x: EnemyCombatant): string => foeBaseName(x.speciesId, x.variant);
  const label = base(e);
  const twin = battle.enemies.some((o, i) => i !== slot && o !== null && base(o) === label);
  return twin ? `${label} (${slotName(slot)})` : label;
}
/** Tên địch kèm ô, không lặp: nếu `foeLabel` đã gắn ô (có địch cùng tên) thì dùng thẳng, không thì thêm "(ô X)". */
export function foeLabelAt(battle: BattleState, slot: Slot): string {
  const l = foeLabel(battle, slot);
  return l.endsWith(`(${slotName(slot)})`) ? l : `${l} (ô ${slotName(slot)})`;
}
/** T-138. Tiêu đề trận: một địch là tên, nhiều địch là "A, B và C" (loài trùng gộp một lần). */
export function foesTitle(battle: BattleState): string {
  const names: string[] = [];
  for (const e of battle.enemies) {
    if (!e) continue;
    const n = foeBaseName(e.speciesId, e.variant);
    if (!names.includes(n)) names.push(n);
  }
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} và ${names[names.length - 1]}`;
}
export const intentName = (id: string): string => INTENTS[id]?.name ?? id;
export const skillNameOf = (f: Fighter): string => {
  const skillId = SPECIES[f.speciesId]?.skillId;
  return (skillId && SKILLS[skillId]?.name) || 'Kỹ năng';
};

/** Pet còn HP theo thứ tự ô trái → giữa → phải. */
export function aliveUids(battle: BattleState): PetUid[] {
  const out: PetUid[] = [];
  for (const uid of battle.slots) if (uid && (battle.fighters[uid]?.hp ?? 0) > 0) out.push(uid);
  return out;
}

export const canUseSkill = (f: Fighter): boolean => f.focus >= 1;
export const SKILL_BLOCKED_REASON = 'Cần Tập trung từ 1 trở lên (đánh thường để tích Tập trung).';

/** Có ô địch đã chọn (và biết trận) thì thêm " → <địch> (ô X)". */
export function commandLabel(cmd: PetCommand | undefined, battle?: BattleState): string {
  if (!cmd) return 'Chưa chọn lệnh';
  const aim = (cmd.kind === 'danh-thuong' || cmd.kind === 'ky-nang') && cmd.targetEnemySlot !== undefined && battle
    ? ` → ${foeLabelAt(battle, cmd.targetEnemySlot)}` : '';
  switch (cmd.kind) {
    case 'danh-thuong': return `Đánh thường${aim}`;
    case 'ky-nang': return `Kỹ năng${aim}`;
    case 'phong-thu': return 'Phòng thủ';
    case 'doi-cho': return `Đổi chỗ với ô ${slotName(cmd.withSlot)}`;
  }
}

/** T-138. Lệnh này đánh địch (cần chọn ô địch khi có từ hai địch sống)? Tán Che, Vỏ Xoắn là kỹ năng phòng thủ nên không. */
export function isAttack(battle: BattleState, uid: PetUid, kind: PetCommand['kind']): boolean {
  if (kind === 'danh-thuong') return true;
  if (kind !== 'ky-nang') return false;
  const f = battle.fighters[uid];
  const skillId = f ? SPECIES[f.speciesId]?.skillId : undefined;
  return !!skillId && SKILLS[skillId]?.kind === 'damage';
}
export const needsTargetPick = (battle: BattleState, uid: PetUid, kind: PetCommand['kind']): boolean =>
  isAttack(battle, uid, kind) && livingEnemySlots(battle.enemies).length >= 2;

/** Vòng qua các ô địch còn sống theo hướng `dir`; không còn ô sống thì giữ `from`. */
export function cycleTarget(battle: BattleState, from: Slot, dir: 1 | -1): Slot {
  const alive = livingEnemySlots(battle.enemies);
  if (alive.length === 0) return from;
  const at = alive.indexOf(from);
  if (at < 0) return (dir === 1 ? alive.find((s) => s > from) ?? alive[0] : [...alive].reverse().find((s) => s < from) ?? alive[alive.length - 1]) as Slot;
  return alive[(at + dir + alive.length) % alive.length] as Slot;
}

/** Ô địch gợi ý khi mở bước chọn: mục tiêu cũ trong bản nháp nếu địch đó còn sống, không thì địch sống trái nhất. */
export function defaultTarget(battle: BattleState, draft: Draft, uid: PetUid): Slot {
  const old = draft[uid];
  const prev = old && (old.kind === 'danh-thuong' || old.kind === 'ky-nang') ? old.targetEnemySlot : undefined;
  if (prev !== undefined && (battle.enemies[prev]?.hp ?? 0) > 0) return prev;
  return livingEnemySlots(battle.enemies)[0] ?? leadEnemySlot(battle);
}

/** Gán lệnh cho một pet, kiểm cùng các điều kiện lúc chọn mà luật sẽ kiểm lại khi giải quyết vòng. */
export function setCommand(battle: BattleState, draft: Draft, uid: PetUid, cmd: PetCommand): DraftResult {
  const f = battle.fighters[uid];
  if (!f || f.hp <= 0) return { ok: false, reason: 'Pet này đã gục, không nhận lệnh.' };
  if (cmd.kind === 'ky-nang' && !canUseSkill(f)) return { ok: false, reason: SKILL_BLOCKED_REASON };
  if ((cmd.kind === 'danh-thuong' || cmd.kind === 'ky-nang') && isAttack(battle, uid, cmd.kind)) {
    const t = cmd.targetEnemySlot;
    if (t !== undefined && (battle.enemies[t]?.hp ?? 0) <= 0) return { ok: false, reason: 'Địch đó đã gục.' };
    if (t === undefined && livingEnemySlots(battle.enemies).length >= 2) return { ok: false, reason: 'Hãy chọn địch để đánh (←/→ rồi Enter).' };
  }
  if (cmd.kind === 'doi-cho') {
    const own = battle.slots.indexOf(uid);
    const other = battle.slots[cmd.withSlot];
    if (cmd.withSlot === own) return { ok: false, reason: 'Hãy chọn ô khác với ô của pet này.' };
    if (!other || (battle.fighters[other]?.hp ?? 0) <= 0) return { ok: false, reason: 'Ô đó không có pet còn HP để đổi chỗ.' };
    const clash = Object.entries(draft).some(([u, c]) => u !== uid && c?.kind === 'doi-cho');
    if (clash) return { ok: false, reason: 'Mỗi vòng chỉ đổi chỗ được một lần.' };
  }
  return { ok: true, draft: { ...draft, [uid]: cmd } };
}

export function buildPlan(battle: BattleState, draft: Draft): PlanResult {
  const commands: Record<PetUid, PetCommand> = {};
  for (const uid of aliveUids(battle)) {
    const c = draft[uid];
    if (!c) return { ok: false, reason: `${petName(battle, uid)} chưa có lệnh.` };
    // T-138. Có từ hai địch sống thì luật bắt chọn ô địch: UI không tự gán nữa mà báo thiếu.
    const needsTarget = (c.kind === 'danh-thuong' || c.kind === 'ky-nang') && c.targetEnemySlot === undefined
      && isAttack(battle, uid, c.kind) && livingEnemySlots(battle.enemies).length >= 2;
    if (needsTarget) return { ok: false, reason: `${petName(battle, uid)} chưa chọn địch để đánh.` };
    commands[uid] = c;
  }
  return { ok: true, plan: { round: battle.round, commands } };
}

/** Pet kế tiếp (vòng tròn, bắt đầu sau `from`) chưa có lệnh; null nếu đủ lệnh. */
export function nextUnassigned(battle: BattleState, draft: Draft, from: PetUid | null): PetUid | null {
  const alive = aliveUids(battle);
  const start = from ? alive.indexOf(from) : -1;
  for (let i = 1; i <= alive.length; i++) {
    const uid = alive[(start + i + alive.length) % alive.length];
    if (uid && !draft[uid]) return uid;
  }
  return null;
}

export function cycleUid(battle: BattleState, from: PetUid | null, dir: 1 | -1): PetUid | null {
  const alive = aliveUids(battle);
  if (alive.length === 0) return null;
  const i = from ? alive.indexOf(from) : -1;
  return alive[(i + dir + alive.length * 2) % alive.length] ?? null;
}

export interface IntentBanner {
  text: string;
  targetSlot: Slot | null;
}
export function intentBanner(battle: BattleState): IntentBanner {
  const slot = leadEnemySlot(battle);
  const view = enemyIntentView(battle, slot);
  return { text: view?.text ?? '', targetSlot: leadEnemy(battle).intent.targetSlot };
}

const times = (pct: number): string => `×${String(pct / 100).replace('.', ',')}`;

/** Nhãn hiệu ứng đang áp lên sát thương của người chơi (Xòe Tán, Húc Vỏ); rỗng khi không có. */
export function effectLabels(battle: BattleState, slot: Slot = leadEnemySlot(battle)): string[] {
  const out: string[] = [];
  const foe = battle.enemies[slot];
  if (!foe) return out;
  const { playerDamagePct: p, exposedPct: x } = foe;
  if (p !== 100) out.push(`Sát thương của bạn ${times(p)} vòng này`);
  if (x !== 100) out.push(`Địch lộ điểm yếu ${times(x)}`);
  return out;
}

/** T-138. Hệ hiển thị trên thẻ. */
export const ELEMENT_LABEL: Readonly<Record<Element, string>> = { mam: 'Mầm', da: 'Đá', hon: 'Hồn', 'di-tinh': 'Dị Tinh', gio: 'Gió' };
export const elementOf = (speciesId: string): Element | undefined => SPECIES[speciesId]?.element;
/** Trận này có luật hệ khắc và Giáp Gai (trận hang) không. */
export const elementsShown = (battle: BattleState): boolean => ENCOUNTERS[battle.encounterId]?.elementCounter === true;
/** Pet `uid` khắc địch ở `enemySlot` không (chỉ khi trận bật luật hệ khắc). */
export function counterPreview(battle: BattleState, uid: PetUid, enemySlot: Slot): boolean {
  const f = battle.fighters[uid];
  const e = battle.enemies[enemySlot];
  return elementsShown(battle) && !!f && !!e && elementBeats(elementOf(f.speciesId), elementOf(e.speciesId));
}

/** Thanh giáp của địch ở `slot`: số mảnh còn lại và tối đa; null nếu địch không có giáp (hoặc giáp tối đa 0). */
export function armorView(battle: BattleState, slot: Slot): { armor: number; max: number } | null {
  const e = battle.enemies[slot];
  const enc = ENCOUNTERS[battle.encounterId];
  if (!e || e.armor === undefined || !enc) return null;
  const max = enemyDefsOf(enc)[slot]?.armor ?? 0;
  return max > 0 ? { armor: e.armor, max } : null;
}

/** Nhãn "Ô Gai · còn N vòng" của một ô ta; null khi ô không có gai. */
export function spikeBadge(battle: BattleState, slot: Slot): string | null {
  const n = battle.spikes[slot] ?? 0;
  return n > 0 ? `Ô Gai · còn ${n} vòng` : null;
}

/** Hợp các ô ta bị ý định của mọi địch còn sống nhắm (diện rộng tô nhiều ô). */
export function threatSlots(battle: BattleState): Slot[] {
  const out = new Set<Slot>();
  for (const s of livingEnemySlots(battle.enemies)) for (const t of intentSlots(battle.enemies[s]!.intent)) out.add(t);
  return [...out].sort() as Slot[];
}

export interface EnemyIntentView {
  text: string;
  /** Ô ta bị nhắm, tăng dần. */
  targetSlots: Slot[];
  isArea: boolean;
  /** Ý định đặt Ô Gai. */
  spikes: boolean;
}

/** Thẻ ý định riêng của một địch còn sống (T-138); null cho ô trống hoặc địch đã gục. */
export function enemyIntentView(battle: BattleState, slot: Slot): EnemyIntentView | null {
  const e = battle.enemies[slot];
  if (!e || e.hp <= 0) return null;
  const intent = e.intent;
  if (intent.intentId === CHOANG_INTENT_ID) return { text: 'Choáng · không làm gì', targetSlots: [], isArea: false, spikes: false };
  const def = INTENTS[intent.intentId];
  const name = intentName(intent.intentId);
  const targetSlots = intentSlots(intent);
  const area = def?.area ?? 'don';
  const isArea = area !== 'don';
  const spikes = def?.effect === 'o-gai';
  let dmg: string;
  if (!def || def.power <= 0) dmg = 'không gây sát thương';
  else if (isArea) dmg = `${Math.max(1, Math.floor((def.power * AREA_PCT[area]) / 100))} sát thương mỗi ô (${AREA_PCT[area]}%)`;
  else dmg = `${def.power} sát thương`;
  let where = '';
  if (area === 'ca-hang') where = ' → cả hàng';
  else if (targetSlots.length > 0) where = ` → ô ${targetSlots.map(slotName).join(' + ')}`;
  const tail = def?.effect === 'player-damage-50-next-round' ? ' · vòng sau bạn gây ×0,5' : spikes ? ' · đặt Ô Gai' : '';
  return { text: `${name} · ${dmg}${where}${tail}`, targetSlots, isArea, spikes };
}

/** Chữ nổi trên thẻ địch sau một vòng: Khắc hệ!, Vỡ giáp!, Giai đoạn 2!. */
export function roundCallouts(events: readonly BattleEvent[]): Array<{ enemySlot: Slot; text: string }> {
  const out: Array<{ enemySlot: Slot; text: string }> = [];
  for (const e of events) {
    if (e.kind === 'pet-danh' && e.elementCounter) out.push({ enemySlot: e.enemySlot, text: 'Khắc hệ!' });
    else if (e.kind === 'vo-giap') out.push({ enemySlot: e.enemySlot, text: 'Vỡ giáp!' });
    else if (e.kind === 'doi-giai-doan') out.push({ enemySlot: e.enemySlot, text: `Giai đoạn ${e.phase}!` });
  }
  return out;
}

export interface SwapPreview {
  /** Tên pet ở ô trái, giữa, phải sau hoán đổi ('' nếu ô trống). */
  after: [string, string, string];
  initiatorUid: PetUid;
  partnerUid: PetUid;
  /** Câu hiện trên thẻ pet khởi xướng. */
  initiatorNote: string;
  /** Câu xem trước vị trí cuối. */
  text: string;
}

/** Xem trước đổi chỗ theo lệnh đã chọn trong bản nháp; null nếu không có lệnh đổi chỗ hợp lệ. */
export function swapPreview(battle: BattleState, draft: Draft): SwapPreview | null {
  for (const [uid, cmd] of Object.entries(draft)) {
    if (cmd?.kind !== 'doi-cho') continue;
    const own = battle.slots.indexOf(uid);
    const partner = battle.slots[cmd.withSlot];
    if (own < 0 || !partner || own === cmd.withSlot) return null;
    const slots = [...battle.slots];
    slots[own] = partner;
    slots[cmd.withSlot] = uid;
    const after = [0, 1, 2].map((i) => { const u = slots[i]; return u ? petName(battle, u) : ''; }) as [string, string, string];
    const text = `Sau đổi: ${[0, 1, 2].map((i) => `${slotName(i)} ${after[i] || 'trống'}`).join(' · ')}`;
    return { after, initiatorUid: uid, partnerUid: partner, initiatorNote: `Mất lượt · đổi với ${petName(battle, partner)}`, text };
  }
  return null;
}

/** Câu nhật ký ngắn cho một sự kiện; null nếu sự kiện chỉ phục vụ hiển thị khác (ví dụ ý định mới). */
export function describeEvent(battle: BattleState, e: BattleEvent, shifted: ReadonlySet<Slot> = new Set()): string | null {
  const foeAt = (slot: Slot): string => foeLabel(battle, slot);
  const pet = (uid: PetUid): string => petName(battle, uid);
  switch (e.kind) {
    case 'doi-cho':
      return `${pet(e.initiatorUid)} đổi chỗ với ${pet(e.partnerUid)} (sang ô ${slotName(e.toSlot)}).`;
    case 'pet-danh':
      return `${pet(e.uid)} ${e.via === 'ky-nang' ? 'dùng kỹ năng' : 'đánh thường'}, gây ${e.damage} sát thương${e.elementCounter ? ' (khắc hệ!)' : ''} (${foeAt(e.enemySlot)} còn ${e.enemyHp} HP).`;
    case 'pet-phong-thu': {
      const how = e.via === 'ky-nang' ? 'dùng kỹ năng phòng thủ' : 'phòng thủ';
      const ref = e.reflect > 0 ? `, phản đòn ${e.reflect}` : '';
      return `${pet(e.uid)} ${how}, giảm ${e.reductionPct}% sát thương${ref}.`;
    }
    case 'dich-chuan-bi':
      return `${foeAt(e.enemySlot)} chuẩn bị ${intentName(e.intentId)}.`;
    case 'dich-danh': {
      const cut = e.reductionPct > 0 ? ` (đã giảm ${e.reductionPct}%)` : '';
      return `${foeAt(e.enemySlot)} dùng ${intentName(e.intentId)} vào ${pet(e.uid)} ở ô ${slotName(e.slot)}: ${e.damage} sát thương${cut}, còn ${e.hp} HP.`;
    }
    case 'truot':
      return `${foeAt(e.enemySlot)} dùng ${intentName(e.intentId)} nhưng trượt ô ${slotName(e.slot)}.`;
    case 'hieu-ung':
      return e.effect === 'giam-sat-thuong-nguoi-choi'
        ? `Vòng sau sát thương của bạn chỉ còn ${e.pct}%.`
        : `${foeAt(e.enemySlot)} lộ điểm yếu: vòng sau sát thương của bạn tăng lên ${e.pct}%.`;
    case 'phan-don':
      return `${pet(e.uid)} phản đòn ${e.damage} sát thương (${foeAt(e.enemySlot)} còn ${e.enemyHp} HP).`;
    case 'pet-guc':
      return `${pet(e.uid)} gục.`;
    case 'dich-guc':
      return `${foeAt(e.enemySlot)} gục.`;
    // T-134: câu tối thiểu cho sự kiện M6; T-138 làm lại phần hiển thị.
    case 'doi-muc-tieu':
      return `${pet(e.uid)} đổi sang đánh ${foeAt(e.toEnemySlot)} (ô ${slotName(e.toEnemySlot)}).`;
    case 'mat-giap':
      return `${foeAt(e.enemySlot)} mất một mảnh Giáp Gai (còn ${e.armor}).`;
    case 'vo-giap':
      // Vỡ giáp cùng vòng đổi giai đoạn thì không choáng (T-147 G2).
      return `Giáp Gai của ${foeAt(e.enemySlot)} vỡ! Nó ${shifted.has(e.enemySlot) ? '' : 'choáng và '}lộ điểm yếu.`;
    case 'doi-giai-doan':
      return `${foeAt(e.enemySlot)} nổi giận, sang giai đoạn ${e.phase}! Giáp Gai hồi ${e.armor} mảnh.`;
    case 'dich-choang':
      return `${foeAt(e.enemySlot)} đang choáng, không làm gì.`;
    case 'o-gai-dat':
      return `Ô Gai mọc ở ô ${slotName(e.slot)} (${e.rounds} vòng).`;
    case 'o-gai-dam':
      return `Ô Gai đâm ${pet(e.uid)} ở ô ${slotName(e.slot)}: ${e.damage} sát thương, còn ${e.hp} HP.`;
    case 'o-gai-het':
      return `Ô Gai ở ô ${slotName(e.slot)} tan.`;
    case 'thang':
      return 'Bạn thắng trận!';
    case 'thua':
      return 'Cả đội đã gục.';
    case 'y-dinh-moi':
      return null;
  }
}

export function describeEvents(battle: BattleState, events: readonly BattleEvent[]): string[] {
  const out: string[] = [];
  const shifted = new Set<Slot>(events.flatMap((e) => (e.kind === 'doi-giai-doan' ? [e.enemySlot] : [])));
  for (const e of events) {
    const s = describeEvent(battle, e, shifted);
    if (s) out.push(s);
  }
  return out;
}

/**
 * Áp các sự kiện lên bản chụp trận để vẫn hiển thị HP, Tập trung, vị trí đúng sau khi trận kết thúc
 * (lúc đó `state.session.battle` đã là null). Chỉ chạm các trường hiển thị.
 */
export function foldEvents(battle: BattleState, events: readonly BattleEvent[]): BattleState {
  const fighters = { ...battle.fighters };
  const slots = [...battle.slots] as BattleState['slots'];
  const enemies = [...battle.enemies] as BattleState['enemies'];
  const spikes = { ...battle.spikes };
  const mend = (slot: Slot, p: Partial<EnemyCombatant>): void => {
    const e = enemies[slot];
    if (e) enemies[slot] = { ...e, ...p };
  };
  const hurt = (slot: Slot, hp: number): void => {
    const e = enemies[slot];
    if (e) enemies[slot] = { ...e, hp };
  };
  const patch = (uid: PetUid, p: Partial<Fighter>): void => {
    const f = fighters[uid];
    if (f) fighters[uid] = { ...f, ...p };
  };
  for (const e of events) {
    switch (e.kind) {
      case 'doi-cho': {
        const a = slots.indexOf(e.initiatorUid);
        const b = slots.indexOf(e.partnerUid);
        if (a >= 0 && b >= 0) { slots[a] = e.partnerUid; slots[b] = e.initiatorUid; }
        break;
      }
      case 'pet-danh': hurt(e.enemySlot, e.enemyHp); patch(e.uid, { focus: e.focus as Fighter['focus'] }); break;
      case 'pet-phong-thu': patch(e.uid, { focus: e.focus as Fighter['focus'] }); break;
      case 'dich-danh': patch(e.uid, { hp: e.hp }); break;
      case 'phan-don': hurt(e.enemySlot, e.enemyHp); break;
      case 'o-gai-dam': patch(e.uid, { hp: e.hp }); spikes[e.slot] = Math.max(0, spikes[e.slot] - 1); break;
      case 'o-gai-dat': spikes[e.slot] = e.rounds; break;
      case 'o-gai-het': spikes[e.slot] = 0; break;
      case 'mat-giap': mend(e.enemySlot, { armor: e.armor }); break;
      case 'vo-giap': mend(e.enemySlot, { armor: 0 }); break;
      case 'doi-giai-doan': mend(e.enemySlot, { phase: e.phase, armor: e.armor }); break;
      case 'pet-guc': patch(e.uid, { hp: 0 }); break;
      case 'dich-guc': hurt(e.enemySlot, 0); break;
      default: break;
    }
  }
  return { ...battle, fighters, slots, enemies, spikes };
}

/** T-114. Dựng `StageView` (kiểu ở tầng game, T-130 G1) từ trạng thái trận. `pick`: ô địch đang chọn (T-138). */
export function stageView(battle: BattleState, active: PetUid | null, ended: boolean, pick: Slot | null = null): StageView {
  const slots = [0, 1, 2].map((i) => {
    const uid = battle.slots[i];
    const f = uid ? battle.fighters[uid] : undefined;
    return uid && f ? { uid, speciesId: f.speciesId, down: f.hp <= 0 } : null;
  }) as StageView['slots'];
  const own = active ? battle.slots.indexOf(active) : -1;
  const enemies = battle.enemies.map((e) => (e
    ? { speciesId: e.speciesId, variant: e.variant, down: e.hp <= 0, armor: e.armor ?? null }
    : null)) as StageEnemies;
  return {
    slots,
    enemies,
    activeSlot: !ended && own >= 0 ? (own as Slot) : null,
    targetSlot: ended ? null : intentBanner(battle).targetSlot,
    targetSlots: ended ? [] : threatSlots(battle),
    pickSlot: ended ? null : pick,
    spikes: [battle.spikes[0] ?? 0, battle.spikes[1] ?? 0, battle.spikes[2] ?? 0],
  };
}

/**
 * T-155. `StageView` khi HUD đi theo nhịp sân. Pet, địch, gục, ô đang chọn lệnh và ô địch đang chọn theo trạng thái thật
 * (`real`; sân tự hoãn gục tới sau cú đánh cuối). Dấu ô bị nhắm và giáp theo trạng thái HUD đang hiển thị (`shown`): dấu nhắm
 * giữ ý định đang diễn tới khi sân diễn xong, giáp mất đúng lúc mat-giap/vo-giap diễn. `ended`: trận đã kết thúc theo luật
 * (hết chọn lệnh); `over`: sân đã diễn xong vòng cuối (hết dấu nhắm).
 */
export function pacedStageView(real: BattleState, shown: BattleState, active: PetUid | null, ended: boolean, over: boolean, pick: Slot | null = null): StageView {
  const v = stageView(real, active, ended, pick);
  const enemies = v.enemies.map((e, i) => (e ? { ...e, armor: shown.enemies[i]?.armor ?? null } : null)) as StageEnemies;
  return {
    ...v,
    enemies,
    targetSlot: over ? null : intentBanner(shown).targetSlot,
    targetSlots: over ? [] : threatSlots(shown),
    spikes: [shown.spikes[0] ?? 0, shown.spikes[1] ?? 0, shown.spikes[2] ?? 0],
  };
}

/**
 * T-132. Việc làm khi bấm Chốt vòng/Enter: sân đang diễn thì tua trước, rồi chốt ngay nếu đã đủ lệnh; sân rảnh thì chốt.
 * T-155 (review vòng 1): `paced` = HUD còn theo nhịp sân (băng ý định, dấu Bị nhắm còn là của vòng đang diễn, ý định vòng sau
 * chưa hiện). Khi đó Enter chỉ tua cho HUD về trạng thái thật, không chốt: người chơi phải thấy ý định mới rồi bấm lần nữa.
 */
export function submitIntent(stageBusy: boolean, ready: boolean, paced = false): { fastForward: boolean; submit: boolean } {
  if (paced) return { fastForward: true, submit: false };
  return stageBusy ? { fastForward: true, submit: ready } : { fastForward: false, submit: true };
}

/** T-155. Nút Chốt bấm được: chưa gửi lệnh, trận chưa kết thúc, đủ lệnh, và HUD đã hiện ý định thật của vòng mới. */
export function canSubmit(locked: boolean, closed: boolean, ready: boolean, paced: boolean): boolean {
  return !locked && !closed && ready && !paced;
}

/** T-132. Nhãn và trạng thái nút chốt. Sân bận mà chưa đủ lệnh: nút khóa như cũ (Enter vẫn tua). T-155: HUD còn theo nhịp sân thì chỉ tua. */
export function submitLabel(locked: boolean, stageBusy: boolean, ready = true, paced = false): string {
  if (locked) return 'Đang xử lý...';
  if (paced) return 'Đang diễn… (Enter: tua)';
  if (!stageBusy) return 'Chốt vòng (Enter)';
  return ready ? 'Đang diễn… (Enter: tua và chốt)' : 'Đang diễn… (Enter: tua)';
}

/** Lời kết trận thêm cho trận hang (T-137, M6 §2, §4). Trận ngoài hang: thua giữ lời cũ, thắng không thêm gì. */
export interface EndNote {
  lose: { text: string; button: string };
  /** Câu nối sau "Bạn đã thắng …" (rỗng nếu không có). */
  winExtra: string;
}

const LOSE_TRAM = { text: 'Cả đội đã gục. Bạn được đưa về Trạm Giao Giới, đội đã hồi phục.', button: 'Về Trạm (Enter)' };

export function endNote(events: readonly GameEvent[]): EndNote {
  let lose = LOSE_TRAM;
  const extra: string[] = [];
  for (const e of events) {
    if (e.kind === 'region-entered') {
      const room = roomOf(e.regionId, DUNGEONS);
      if (room && e.spawnId === SPAWN_DAI) {
        lose = { text: `Cả đội đã gục. Bạn được đưa về Đài Lửa Tinh ở ${room.room.name}, đội đã hồi phục.`, button: 'Về Đài Lửa Tinh (Enter)' };
      } else if (room) {
        lose = { text: `Cả đội đã gục. Bạn được đưa về ${room.room.name}, đội đã hồi phục.`, button: `Về ${room.room.name} (Enter)` };
      }
    } else if (e.kind === 'gai-tan') {
      const names = e.speciesIds.map((id) => SPECIES[id]?.name ?? id);
      extra.push(`Gai tan, ${names.join(' và ')} chạy về rừng.`);
    } else if (e.kind === 'room-cleared') {
      const room = roomOf(e.roomId, DUNGEONS);
      if (room && room.index + 1 < room.dungeon.rooms.length) extra.push('Cửa gai đã mở.');
    }
  }
  return { lose, winExtra: extra.join(' ') };
}
