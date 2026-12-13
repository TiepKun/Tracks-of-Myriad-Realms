import { INTENTS } from '../core/data/intents';
import { SKILLS } from '../core/data/skills';
import { SPECIES } from '../core/data/species';
import type { BattleEvent, BattleState, Fighter, PetCommand, RoundPlan, Slot } from '../core/combat/types';
import type { PetUid } from '../core/ids';
import type { StageView } from '../game/stage-view';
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
export const enemyName = (battle: BattleState): string => SPECIES[battle.enemy.speciesId]?.name ?? battle.enemy.speciesId;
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

export function commandLabel(cmd: PetCommand | undefined): string {
  if (!cmd) return 'Chưa chọn lệnh';
  switch (cmd.kind) {
    case 'danh-thuong': return 'Đánh thường';
    case 'ky-nang': return 'Kỹ năng';
    case 'phong-thu': return 'Phòng thủ';
    case 'doi-cho': return `Đổi chỗ với ô ${slotName(cmd.withSlot)}`;
  }
}

/** Gán lệnh cho một pet, kiểm cùng các điều kiện lúc chọn mà luật sẽ kiểm lại khi giải quyết vòng. */
export function setCommand(battle: BattleState, draft: Draft, uid: PetUid, cmd: PetCommand): DraftResult {
  const f = battle.fighters[uid];
  if (!f || f.hp <= 0) return { ok: false, reason: 'Pet này đã gục, không nhận lệnh.' };
  if (cmd.kind === 'ky-nang' && !canUseSkill(f)) return { ok: false, reason: SKILL_BLOCKED_REASON };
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
  const def = INTENTS[battle.intent.intentId];
  const name = intentName(battle.intent.intentId);
  const t = battle.intent.targetSlot;
  const dmg = def && def.power > 0 ? `${def.power} sát thương` : 'không gây sát thương';
  if (def?.effect === 'player-damage-50-next-round') return { text: `${name} · ${dmg} · vòng sau bạn gây ×0,5`, targetSlot: t };
  return { text: t === null ? `${name} · ${dmg}` : `${name} · ${dmg} → ô ${slotName(t)}`, targetSlot: t };
}

const times = (pct: number): string => `×${String(pct / 100).replace('.', ',')}`;

/** Nhãn hiệu ứng đang áp lên sát thương của người chơi (Xòe Tán, Húc Vỏ); rỗng khi không có. */
export function effectLabels(battle: BattleState): string[] {
  const out: string[] = [];
  const { playerDamagePct: p, exposedPct: x } = battle.enemy;
  if (p !== 100) out.push(`Sát thương của bạn ${times(p)} vòng này`);
  if (x !== 100) out.push(`Địch lộ điểm yếu ${times(x)}`);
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
export function describeEvent(battle: BattleState, e: BattleEvent): string | null {
  const foe = enemyName(battle);
  const pet = (uid: PetUid): string => petName(battle, uid);
  switch (e.kind) {
    case 'doi-cho':
      return `${pet(e.initiatorUid)} đổi chỗ với ${pet(e.partnerUid)} (sang ô ${slotName(e.toSlot)}).`;
    case 'pet-danh':
      return `${pet(e.uid)} ${e.via === 'ky-nang' ? 'dùng kỹ năng' : 'đánh thường'}, gây ${e.damage} sát thương (${foe} còn ${e.enemyHp} HP).`;
    case 'pet-phong-thu': {
      const how = e.via === 'ky-nang' ? 'dùng kỹ năng phòng thủ' : 'phòng thủ';
      const ref = e.reflect > 0 ? `, phản đòn ${e.reflect}` : '';
      return `${pet(e.uid)} ${how}, giảm ${e.reductionPct}% sát thương${ref}.`;
    }
    case 'dich-chuan-bi':
      return `${foe} chuẩn bị ${intentName(e.intentId)}.`;
    case 'dich-danh': {
      const cut = e.reductionPct > 0 ? ` (đã giảm ${e.reductionPct}%)` : '';
      return `${foe} dùng ${intentName(e.intentId)} vào ${pet(e.uid)} ở ô ${slotName(e.slot)}: ${e.damage} sát thương${cut}, còn ${e.hp} HP.`;
    }
    case 'truot':
      return `${foe} dùng ${intentName(e.intentId)} nhưng trượt ô ${slotName(e.slot)}.`;
    case 'hieu-ung':
      return e.effect === 'giam-sat-thuong-nguoi-choi'
        ? `Vòng sau sát thương của bạn chỉ còn ${e.pct}%.`
        : `${foe} lộ điểm yếu: vòng sau sát thương của bạn tăng lên ${e.pct}%.`;
    case 'phan-don':
      return `${pet(e.uid)} phản đòn ${e.damage} sát thương (${foe} còn ${e.enemyHp} HP).`;
    case 'pet-guc':
      return `${pet(e.uid)} gục.`;
    case 'dich-guc':
      return `${foe} gục.`;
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
  for (const e of events) {
    const s = describeEvent(battle, e);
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
  const enemy = { ...battle.enemy };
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
      case 'pet-danh': enemy.hp = e.enemyHp; patch(e.uid, { focus: e.focus as Fighter['focus'] }); break;
      case 'pet-phong-thu': patch(e.uid, { focus: e.focus as Fighter['focus'] }); break;
      case 'dich-danh': patch(e.uid, { hp: e.hp }); break;
      case 'phan-don': enemy.hp = e.enemyHp; break;
      case 'pet-guc': patch(e.uid, { hp: 0 }); break;
      case 'dich-guc': enemy.hp = 0; break;
      default: break;
    }
  }
  return { ...battle, fighters, slots, enemy };
}

/** T-114. Dựng `StageView` (kiểu ở tầng game, T-130 G1) từ trạng thái trận. */
export function stageView(battle: BattleState, active: PetUid | null, ended: boolean): StageView {
  const slots = [0, 1, 2].map((i) => {
    const uid = battle.slots[i];
    const f = uid ? battle.fighters[uid] : undefined;
    return uid && f ? { uid, speciesId: f.speciesId, down: f.hp <= 0 } : null;
  }) as StageView['slots'];
  const own = active ? battle.slots.indexOf(active) : -1;
  return {
    slots,
    enemy: { speciesId: battle.enemy.speciesId, down: battle.enemy.hp <= 0 },
    activeSlot: !ended && own >= 0 ? (own as Slot) : null,
    targetSlot: ended ? null : intentBanner(battle).targetSlot,
  };
}

/** T-132. Việc làm khi bấm Chốt vòng/Enter: sân đang diễn thì tua trước, rồi chốt ngay nếu đã đủ lệnh; sân rảnh thì chốt. */
export function submitIntent(stageBusy: boolean, ready: boolean): { fastForward: boolean; submit: boolean } {
  return stageBusy ? { fastForward: true, submit: ready } : { fastForward: false, submit: true };
}

/** T-132. Nhãn và trạng thái nút chốt. Sân bận mà chưa đủ lệnh: nút khóa như cũ (Enter vẫn tua). */
export function submitLabel(locked: boolean, stageBusy: boolean, ready = true): string {
  if (locked) return 'Đang xử lý...';
  if (!stageBusy) return 'Chốt vòng (Enter)';
  return ready ? 'Đang diễn… (Enter: tua và chốt)' : 'Đang diễn… (Enter: tua)';
}
