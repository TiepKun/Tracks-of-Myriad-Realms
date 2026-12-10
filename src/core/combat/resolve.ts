import type { PetUid } from '../ids';
import type { IntentDef, SkillDef, Slot, SpeciesDef } from '../data/types';
import { announceIntent } from './intent';
import type {
  BattleEvent, BattleState, Fighter, GameData, PetCommand, ResolveResult, RoundPlan,
} from './types';

const SLOTS: readonly Slot[] = [0, 1, 2];
const GUARD_PCT = 50;

const own = <T>(rec: Readonly<Record<string, T>>, k: string): T | undefined =>
  Object.hasOwn(rec, k) ? rec[k] : undefined;

/** Giá trị theo cấp (cấp 1 = phần tử đầu); cấp vượt bảng dùng phần tử cuối. */
function byLevel(arr: readonly number[] | undefined, level: number): number | undefined {
  if (arr === undefined || arr.length === 0) return undefined;
  const i = Math.min(Math.max(1, Math.trunc(level)), arr.length) - 1;
  return arr[i];
}

const fail = (reason: string): ResolveResult => ({ ok: false, reason });

interface Guard { reductionPct: number; reflect: number }

/** Sát thương pet lên địch: max(1, floor(power × exposedPct × playerDamagePct / 10000)). */
function petDamage(power: number, exposedPct: number, playerDamagePct: number): number {
  if (power <= 0) return 0;
  return Math.max(1, Math.floor((power * exposedPct * playerDamagePct) / 10000));
}

/** Sát thương địch lên pet: max(1, floor(power × (100 − giảm) / 100)). */
function enemyDamage(power: number, reductionPct: number): number {
  if (power <= 0) return 0;
  return Math.max(1, Math.floor((power * (100 - reductionPct)) / 100));
}

function isCommand(c: unknown): c is PetCommand {
  if (typeof c !== 'object' || c === null) return false;
  const k = (c as { kind?: unknown }).kind;
  return k === 'danh-thuong' || k === 'ky-nang' || k === 'phong-thu' || k === 'doi-cho';
}

function slotOf(slots: readonly (PetUid | null)[], uid: PetUid): Slot | undefined {
  const i = slots.indexOf(uid);
  return i === 0 || i === 1 || i === 2 ? i : undefined;
}

function fighterOf(battle: BattleState, uid: PetUid): Fighter | undefined {
  return own(battle.fighters, uid);
}

interface Checked {
  intent: IntentDef;
  loop: readonly string[];
  /** uid pet đứng ô ở thứ tự trái → phải, chỉ pet còn HP. */
  aliveUids: PetUid[];
  swap: { uid: PetUid; withSlot: Slot } | null;
}

/** Bước 1: kiểm. Trả chuỗi lý do tiếng Việt, hoặc dữ liệu đã tra để các bước sau dùng. */
function check(battle: BattleState, plan: RoundPlan, data: GameData): string | Checked {
  if (battle.phase !== 'lap-lenh') return 'Trận đã kết thúc, không nhận thêm lệnh.';
  if (plan.round !== battle.round) {
    return `Lệnh thuộc vòng ${plan.round} nhưng trận đang ở vòng ${battle.round}.`;
  }
  const encounter = own(data.encounters, battle.encounterId);
  if (encounter === undefined) return `Điểm gặp "${battle.encounterId}" không có trong dữ liệu.`;
  const loop = encounter.intentLoop;
  if (loop.length === 0) return 'Điểm gặp chưa có chu kỳ ý định.';
  const intent = own(data.intents, battle.intent.intentId);
  if (intent === undefined) return `Ý định "${battle.intent.intentId}" không có trong dữ liệu.`;
  if (own(data.species, battle.enemy.speciesId) === undefined) {
    return `Loài đối thủ "${battle.enemy.speciesId}" không có trong dữ liệu.`;
  }

  const aliveUids: PetUid[] = [];
  for (const slot of SLOTS) {
    const uid = battle.slots[slot];
    if (uid === null) continue;
    const f = fighterOf(battle, uid);
    if (f === undefined) return `Pet "${uid}" ở ô ${slot + 1} thiếu dữ liệu trận.`;
    if (f.hp > 0) aliveUids.push(uid);
  }

  const cmds = plan.commands;
  if (typeof cmds !== 'object' || cmds === null) return 'Kế hoạch vòng không có danh sách lệnh.';
  for (const uid of Object.keys(cmds)) {
    if (!aliveUids.includes(uid)) return `Có lệnh thừa cho pet "${uid}" không còn trong vòng này.`;
  }

  let swap: Checked['swap'] = null;
  for (const uid of aliveUids) {
    const cmd = own(cmds, uid);
    if (cmd === undefined) return `Pet "${uid}" chưa có lệnh.`;
    if (!isCommand(cmd)) return `Lệnh của pet "${uid}" không hợp lệ.`;
    const f = fighterOf(battle, uid)!;
    if (cmd.kind === 'ky-nang') {
      if (f.focus < 1) return `Pet "${uid}" chưa đủ Tập trung để dùng kỹ năng.`;
      const sp: SpeciesDef | undefined = own(data.species, f.speciesId);
      const skill: SkillDef | undefined = sp && own(data.skills, sp.skillId);
      if (skill === undefined) return `Kỹ năng của pet "${uid}" không có trong dữ liệu.`;
      const table = skill.kind === 'damage' ? skill.powerByLevel : skill.reductionPctByLevel;
      if (byLevel(table, f.level) === undefined) return `Kỹ năng "${skill.id}" thiếu số liệu theo cấp.`;
    } else if (cmd.kind === 'danh-thuong') {
      if (own(data.species, f.speciesId) === undefined) return `Loài "${f.speciesId}" không có trong dữ liệu.`;
    } else if (cmd.kind === 'doi-cho') {
      if (swap !== null) return 'Mỗi vòng chỉ được đổi chỗ một lần.';
      const w = cmd.withSlot;
      if (w !== 0 && w !== 1 && w !== 2) return 'Ô đổi chỗ không hợp lệ.';
      const mine = slotOf(battle.slots, uid)!;
      if (w === mine) return 'Không thể đổi chỗ với chính mình.';
      const partner = battle.slots[w];
      const pf = partner === null ? undefined : fighterOf(battle, partner);
      if (pf === undefined) return 'Ô đổi chỗ đang trống.';
      if (pf.hp <= 0) return 'Không thể đổi chỗ với pet đã gục.';
      swap = { uid, withSlot: w };
    }
  }
  return { intent, loop, aliveUids, swap };
}

/**
 * Giải quyết một vòng (ARCHITECTURE mục 6). Hàm thuần: không đổi `battle` hay `plan`, không dùng rng.
 * Gửi lại cùng kế hoạch lên trạng thái kết quả bị từ chối (vòng đã đổi hoặc trận đã kết thúc).
 */
export function resolveRound(battle: BattleState, plan: RoundPlan, data: GameData): ResolveResult {
  // 1. Kiểm
  const checked = check(battle, plan, data);
  if (typeof checked === 'string') return fail(checked);
  const { intent, loop, swap } = checked;

  const events: BattleEvent[] = [];
  const slots: BattleState['slots'] = [battle.slots[0], battle.slots[1], battle.slots[2]];
  const fighters: Record<PetUid, Fighter> = {};
  for (const uid of Object.keys(battle.fighters)) {
    Object.defineProperty(fighters, uid, {
      value: { ...battle.fighters[uid]! }, writable: true, enumerable: true, configurable: true,
    });
  }
  const enemy = { ...battle.enemy };
  const fighter = (uid: PetUid): Fighter => own(fighters, uid)!;

  // 2. Đổi chỗ trước; pet khởi xướng mất lượt, pet kia giữ lệnh.
  if (swap !== null) {
    const from = slotOf(slots, swap.uid)!;
    const to = swap.withSlot;
    const partnerUid = slots[to]!;
    slots[from] = partnerUid;
    slots[to] = swap.uid;
    events.push({ kind: 'doi-cho', initiatorUid: swap.uid, partnerUid, fromSlot: from, toSlot: to });
  }

  // 3. Lệnh còn lại theo ô trái → giữa → phải (sau hoán đổi). Lệnh gắn với PetUid.
  const guards = new Map<PetUid, Guard>();
  for (const slot of SLOTS) {
    if (enemy.hp <= 0) break;
    const uid = slots[slot];
    if (uid === null || uid === swap?.uid) continue;
    const f = fighter(uid);
    if (f.hp <= 0) continue; // pet gục bỏ lệnh chưa chạy
    const cmd = own(plan.commands, uid)!;
    const sp = data.species[f.speciesId]!;
    if (cmd.kind === 'danh-thuong') {
      const damage = petDamage(sp.basicPower, enemy.exposedPct, enemy.playerDamagePct);
      enemy.hp = Math.max(0, enemy.hp - damage);
      f.focus = Math.min(2, f.focus + 1) as Fighter['focus'];
      events.push({ kind: 'pet-danh', uid, slot, via: 'danh-thuong', damage, enemyHp: enemy.hp, focus: f.focus });
    } else if (cmd.kind === 'phong-thu') {
      guards.set(uid, { reductionPct: GUARD_PCT, reflect: 0 });
      events.push({ kind: 'pet-phong-thu', uid, slot, via: 'phong-thu', reductionPct: GUARD_PCT, reflect: 0, focus: f.focus });
    } else if (cmd.kind === 'ky-nang') {
      const skill = data.skills[sp.skillId]!;
      f.focus = (f.focus - 1) as Fighter['focus'];
      if (skill.kind === 'damage') {
        const damage = petDamage(byLevel(skill.powerByLevel, f.level)!, enemy.exposedPct, enemy.playerDamagePct);
        enemy.hp = Math.max(0, enemy.hp - damage);
        events.push({ kind: 'pet-danh', uid, slot, via: 'ky-nang', damage, enemyHp: enemy.hp, focus: f.focus });
      } else {
        const reductionPct = byLevel(skill.reductionPctByLevel, f.level)!;
        const reflect = byLevel(skill.reflectByLevel, f.level) ?? 0;
        guards.set(uid, { reductionPct, reflect });
        events.push({ kind: 'pet-phong-thu', uid, slot, via: 'ky-nang', reductionPct, reflect, focus: f.focus });
      }
    }
    if (enemy.hp <= 0) events.push({ kind: 'dich-guc' });
  }

  // Hiệu ứng sinh ra ở vòng này, có tác dụng từ vòng kế tiếp.
  let nextPlayerDamagePct = 100;
  let nextExposedPct = 100;

  // 4. Địch thi triển ý định vào ô đã khóa (nếu còn sống).
  if (enemy.hp > 0) {
    const target = battle.intent.targetSlot;
    if (intent.power <= 0) events.push({ kind: 'dich-chuan-bi', intentId: intent.id });
    if (intent.power > 0 && target !== null) {
      const uid = slots[target];
      const f = uid === null ? undefined : own(fighters, uid);
      if (uid === null || f === undefined || f.hp <= 0) {
        events.push({ kind: 'truot', intentId: intent.id, slot: target });
      } else {
        const guard = guards.get(uid);
        const reductionPct = guard?.reductionPct ?? 0;
        const damage = enemyDamage(intent.power, reductionPct);
        f.hp = Math.max(0, f.hp - damage);
        events.push({
          kind: 'dich-danh', intentId: intent.id, uid, slot: target,
          power: intent.power, reductionPct, damage, hp: f.hp,
        });
        if (reductionPct > 0 && intent.exposesOnBlocked !== undefined) {
          nextExposedPct = intent.exposesOnBlocked;
          events.push({ kind: 'hieu-ung', intentId: intent.id, effect: 'lo-diem-yeu', pct: nextExposedPct });
        }
        if (f.hp <= 0) {
          events.push({ kind: 'pet-guc', uid, slot: target });
        } else if (guard !== undefined && guard.reflect > 0) {
          enemy.hp = Math.max(0, enemy.hp - guard.reflect);
          events.push({ kind: 'phan-don', uid, slot: target, damage: guard.reflect, enemyHp: enemy.hp });
          if (enemy.hp <= 0) events.push({ kind: 'dich-guc' });
        }
      }
    }
    if (intent.effect === 'player-damage-50-next-round') {
      nextPlayerDamagePct = 50;
      events.push({ kind: 'hieu-ung', intentId: intent.id, effect: 'giam-sat-thuong-nguoi-choi', pct: 50 });
    }
  }

  // 5. Kết vòng: thắng trước thua.
  const base = { encounterId: battle.encounterId };
  if (enemy.hp <= 0) {
    events.push({ kind: 'thang' });
    return { ok: true, battle: { ...base, round: battle.round, phase: 'thang', slots, fighters, enemy, intent: { ...battle.intent } }, events };
  }
  if (!SLOTS.some((s) => { const u = slots[s]; return u !== null && fighter(u).hp > 0; })) {
    events.push({ kind: 'thua' });
    return { ok: true, battle: { ...base, round: battle.round, phase: 'thua', slots, fighters, enemy, intent: { ...battle.intent } }, events };
  }

  enemy.playerDamagePct = nextPlayerDamagePct;
  enemy.exposedPct = nextExposedPct;
  enemy.loopIndex = (battle.enemy.loopIndex + 1) % loop.length;
  const nextIntent = own(data.intents, loop[enemy.loopIndex]!);
  if (nextIntent === undefined) return fail(`Ý định "${loop[enemy.loopIndex]}" không có trong dữ liệu.`);
  const announced = announceIntent(slots, fighters, nextIntent);
  const round = battle.round + 1;
  events.push({ kind: 'y-dinh-moi', round, intentId: announced.intentId, targetSlot: announced.targetSlot, loopIndex: enemy.loopIndex });
  return { ok: true, battle: { ...base, round, phase: 'lap-lenh', slots, fighters, enemy, intent: announced }, events };
}
