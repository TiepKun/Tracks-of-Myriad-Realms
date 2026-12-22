import type { PetUid } from '../ids';
import { elementBeats } from '../data/elements';
import { enemyDefsOf, type EnemyDefs } from '../data/enemies';
import type { EncounterEnemyDef, IntentDef, SkillDef, Slot, SpeciesDef } from '../data/types';
import { CHOANG_INTENT_ID } from '../data/intents';
import { announceIntent, intentSlots, livingEnemySlots } from './intent';
import type {
  BattleEvent, BattleIntent, BattleState, EnemyCombatant, EnemySlots, Fighter, GameData, PetCommand, ResolveResult, RoundPlan,
} from './types';

const SLOTS: readonly Slot[] = [0, 1, 2];
const GUARD_PCT = 50;
/** Ô Gai (M6 §3.5): số vòng khi đặt hoặc làm mới, và phần trăm HP tối đa mất mỗi vòng ở bước Ô Gai. */
const SPIKE_ROUNDS = 2;
const SPIKE_HP_PCT = 10;
/** Phần trăm sát thương mỗi ô của ý định diện rộng (M6 §3.4). */
export const AREA_PCT = { 'hai-o': 60, 'ca-hang': 40 } as const;
/** Hệ khắc (M6 §3.6) và vỡ giáp (M6 §3.7). */
const ELEMENT_PCT = 150;
const BREAK_EXPOSED_PCT = 150;
const BREAK_EXPOSED_ROUNDS = 2;
/** Giai đoạn hai khi HP ≤ 50% (một lần). */
const PHASE_HP_PCT = 50;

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

const isSlot = (v: unknown): v is Slot => v === 0 || v === 1 || v === 2;

/** Vòng ý định đang dùng của địch: giai đoạn hai dùng `phase2IntentLoop` nếu có. */
function loopOf(def: EncounterEnemyDef, e: EnemyCombatant): readonly string[] {
  return e.phase === 2 && def.phase2IntentLoop !== undefined ? def.phase2IntentLoop : def.intentLoop;
}

interface Checked {
  defs: EnemyDefs;
  elementCounter: boolean;
  /** uid pet đứng ô ở thứ tự trái → phải, chỉ pet còn HP. */
  aliveUids: PetUid[];
  swap: { uid: PetUid; withSlot: Slot } | null;
  /** Ô địch sống lúc đầu vòng. */
  aliveEnemies: Slot[];
}

/** Bước 1: kiểm. Trả chuỗi lý do tiếng Việt, hoặc dữ liệu đã tra để các bước sau dùng. */
function check(battle: BattleState, plan: RoundPlan, data: GameData): string | Checked {
  if (battle.phase !== 'lap-lenh') return 'Trận đã kết thúc, không nhận thêm lệnh.';
  if (plan.round !== battle.round) {
    return `Lệnh thuộc vòng ${plan.round} nhưng trận đang ở vòng ${battle.round}.`;
  }
  const encounter = own(data.encounters, battle.encounterId);
  if (encounter === undefined) return `Điểm gặp "${battle.encounterId}" không có trong dữ liệu.`;
  const defs = enemyDefsOf(encounter);
  if (!Array.isArray(battle.enemies) || battle.enemies.length !== 3) return 'Trận thiếu ba ô địch.';
  for (const s of SLOTS) {
    const e = battle.enemies[s];
    if (e === null || e === undefined) continue;
    const def = defs[s];
    if (def === null) return `Địch ở ô ${s + 1} không có trong dữ liệu điểm gặp.`;
    if (loopOf(def, e).length === 0) return 'Điểm gặp chưa có chu kỳ ý định.';
    if (e.intent.intentId !== CHOANG_INTENT_ID && own(data.intents, e.intent.intentId) === undefined) {
      return `Ý định "${e.intent.intentId}" không có trong dữ liệu.`;
    }
    if (own(data.species, e.speciesId) === undefined) return `Loài đối thủ "${e.speciesId}" không có trong dữ liệu.`;
  }
  const aliveEnemies = livingEnemySlots(battle.enemies);
  if (aliveEnemies.length === 0) return 'Không còn địch nào còn HP.';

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
    let attacks = false;
    if (cmd.kind === 'ky-nang') {
      if (f.focus < 1) return `Pet "${uid}" chưa đủ Tập trung để dùng kỹ năng.`;
      const sp: SpeciesDef | undefined = own(data.species, f.speciesId);
      const skill: SkillDef | undefined = sp?.skillId === undefined ? undefined : own(data.skills, sp.skillId);
      if (skill === undefined) return `Kỹ năng của pet "${uid}" không có trong dữ liệu.`;
      const table = skill.kind === 'damage' ? skill.powerByLevel : skill.reductionPctByLevel;
      if (byLevel(table, f.level) === undefined) return `Kỹ năng "${skill.id}" thiếu số liệu theo cấp.`;
      attacks = skill.kind === 'damage';
    } else if (cmd.kind === 'danh-thuong') {
      if (own(data.species, f.speciesId) === undefined) return `Loài "${f.speciesId}" không có trong dữ liệu.`;
      attacks = true;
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
    // Chọn mục tiêu (M6 §3.3): bắt buộc khi có từ hai địch sống; có thì phải là địch đang sống.
    // Pet khởi xướng đổi chỗ mất lệnh nên không cần mục tiêu.
    if (attacks && cmd.kind !== 'phong-thu' && cmd.kind !== 'doi-cho') {
      const t = cmd.targetEnemySlot;
      if (t !== undefined) {
        if (!isSlot(t)) return `Ô địch của pet "${uid}" không hợp lệ.`;
        if (!aliveEnemies.includes(t)) return `Địch ở ô ${t + 1} không còn để đánh.`;
      } else if (aliveEnemies.length >= 2) {
        return `Pet "${uid}" chưa chọn địch để đánh.`;
      }
    }
  }
  return { defs, elementCounter: encounter.elementCounter === true, aliveUids, swap, aliveEnemies };
}

/**
 * Giải quyết một vòng (ARCHITECTURE mục 6, M6 §3.2). Hàm thuần: không đổi `battle` hay `plan`, không dùng rng.
 * Thứ tự: đổi chỗ → Ô Gai → lệnh pet trái → phải → địch còn HP trái → phải → kiểm thắng/thua → công bố ý định mới.
 * Gửi lại cùng kế hoạch lên trạng thái kết quả bị từ chối (vòng đã đổi hoặc trận đã kết thúc).
 */
export function resolveRound(battle: BattleState, plan: RoundPlan, data: GameData): ResolveResult {
  // 1. Kiểm
  const checked = check(battle, plan, data);
  if (typeof checked === 'string') return fail(checked);
  const { defs, elementCounter, swap, aliveEnemies } = checked;

  const events: BattleEvent[] = [];
  const slots: BattleState['slots'] = [battle.slots[0], battle.slots[1], battle.slots[2]];
  const fighters: Record<PetUid, Fighter> = {};
  for (const uid of Object.keys(battle.fighters)) {
    Object.defineProperty(fighters, uid, {
      value: { ...battle.fighters[uid]! }, writable: true, enumerable: true, configurable: true,
    });
  }
  const cloneEnemy = (e: EnemyCombatant | null): EnemyCombatant | null =>
    e === null ? null : {
      ...e,
      intent: { ...e.intent, ...(e.intent.targetSlots === undefined ? {} : { targetSlots: [...e.intent.targetSlots] }) },
    };
  const enemies: EnemySlots = [cloneEnemy(battle.enemies[0]), cloneEnemy(battle.enemies[1]), cloneEnemy(battle.enemies[2])];
  const spikes: BattleState['spikes'] = { 0: battle.spikes[0], 1: battle.spikes[1], 2: battle.spikes[2] };
  const fighter = (uid: PetUid): Fighter => own(fighters, uid)!;
  const foe = (s: Slot): EnemyCombatant => enemies[s]!;
  const anyEnemyAlive = (): boolean => livingEnemySlots(enemies).length > 0;
  const anyPetAlive = (): boolean => SLOTS.some((s) => { const u = slots[s]; return u !== null && fighter(u).hp > 0; });

  // Theo dõi theo ô địch trong vòng này.
  const broken = new Set<Slot>(); // vỡ giáp vòng này → lộ điểm yếu từ vòng sau, và choáng nếu không đổi giai đoạn
  const shifted = new Set<Slot>(); // đổi giai đoạn vòng này → vòng ý định mới bắt đầu từ đầu, không choáng
  const nextPlayerDamage = new Map<Slot, number>();
  const nextExposed = new Map<Slot, number>();

  /** Sau khi địch mất HP mà còn sống: đổi giai đoạn một lần khi HP ≤ 50% (M6 §3.7). */
  const checkPhase = (s: Slot): void => {
    const e = foe(s);
    const def = defs[s];
    if (e.hp <= 0 || e.phase !== 1 || def?.phase2IntentLoop === undefined) return;
    if (e.hp * 100 > e.maxHp * PHASE_HP_PCT) return;
    e.phase = 2;
    e.armor = def.armor ?? 0;
    e.loopIndex = 0;
    shifted.add(s);
    events.push({ kind: 'doi-giai-doan', enemySlot: s, phase: 2, armor: e.armor });
  };

  // 2. Đổi chỗ trước; pet khởi xướng mất lượt, pet kia giữ lệnh.
  if (swap !== null) {
    const from = slotOf(slots, swap.uid)!;
    const to = swap.withSlot;
    const partnerUid = slots[to]!;
    slots[from] = partnerUid;
    slots[to] = swap.uid;
    events.push({ kind: 'doi-cho', initiatorUid: swap.uid, partnerUid, fromSlot: from, toSlot: to });
  }

  // 3. Ô Gai (sau đổi chỗ, để né được bằng đổi chỗ): pet còn HP trên ô có gai mất 10% HP tối đa, rồi gai bớt một vòng.
  for (const slot of SLOTS) {
    if (spikes[slot] <= 0) continue;
    const uid = slots[slot];
    const f = uid === null ? undefined : own(fighters, uid);
    if (uid !== null && f !== undefined && f.hp > 0) {
      const damage = Math.max(1, Math.floor((f.maxHp * SPIKE_HP_PCT) / 100));
      f.hp = Math.max(0, f.hp - damage);
      events.push({ kind: 'o-gai-dam', uid, slot, damage, hp: f.hp });
      if (f.hp <= 0) events.push({ kind: 'pet-guc', uid, slot });
    }
    spikes[slot] -= 1;
    if (spikes[slot] === 0) events.push({ kind: 'o-gai-het', slot });
  }

  // 4. Lệnh còn lại theo ô trái → giữa → phải (sau hoán đổi). Lệnh gắn với PetUid.
  const guards = new Map<PetUid, Guard>();
  /** Đòn của pet vào địch: chọn mục tiêu, tính sát thương (hệ khắc), giáp, giai đoạn. */
  const hitEnemy = (uid: PetUid, slot: Slot, via: 'danh-thuong' | 'ky-nang', power: number, wanted: Slot | undefined): void => {
    const f = fighter(uid);
    let target: Slot = wanted ?? aliveEnemies[0]!;
    if (foe(target).hp <= 0) {
      const next = livingEnemySlots(enemies)[0]!;
      events.push({ kind: 'doi-muc-tieu', uid, slot, fromEnemySlot: target, toEnemySlot: next });
      target = next;
    }
    const e = foe(target);
    let damage = petDamage(power, e.exposedPct, e.playerDamagePct);
    const counter = elementCounter && elementBeats(data.species[f.speciesId]?.element, data.species[e.speciesId]?.element);
    if (counter) damage = Math.floor((damage * ELEMENT_PCT) / 100);
    e.hp = Math.max(0, e.hp - damage);
    events.push({
      kind: 'pet-danh', uid, slot, enemySlot: target, via, damage, enemyHp: e.hp, focus: f.focus,
      ...(counter ? { elementCounter: true as const } : {}),
    });
    if (e.hp <= 0) { events.push({ kind: 'dich-guc', enemySlot: target }); return; }
    if (counter && e.armor !== undefined && e.armor > 0) {
      e.armor -= 1;
      events.push({ kind: 'mat-giap', enemySlot: target, armor: e.armor });
      if (e.armor === 0) {
        broken.add(target);
        events.push({ kind: 'vo-giap', enemySlot: target });
      }
    }
    checkPhase(target);
  };

  for (const slot of SLOTS) {
    if (!anyEnemyAlive()) break;
    const uid = slots[slot];
    if (uid === null || uid === swap?.uid) continue;
    const f = fighter(uid);
    if (f.hp <= 0) continue; // pet gục bỏ lệnh chưa chạy
    const cmd = own(plan.commands, uid)!;
    const sp = data.species[f.speciesId]!;
    if (cmd.kind === 'danh-thuong') {
      f.focus = Math.min(2, f.focus + 1) as Fighter['focus'];
      hitEnemy(uid, slot, 'danh-thuong', sp.basicPower, cmd.targetEnemySlot);
    } else if (cmd.kind === 'phong-thu') {
      guards.set(uid, { reductionPct: GUARD_PCT, reflect: 0 });
      events.push({ kind: 'pet-phong-thu', uid, slot, via: 'phong-thu', reductionPct: GUARD_PCT, reflect: 0, focus: f.focus });
    } else if (cmd.kind === 'ky-nang') {
      const skill = data.skills[sp.skillId!]!;
      f.focus = (f.focus - 1) as Fighter['focus'];
      if (skill.kind === 'damage') {
        hitEnemy(uid, slot, 'ky-nang', byLevel(skill.powerByLevel, f.level)!, cmd.targetEnemySlot);
      } else {
        const reductionPct = byLevel(skill.reductionPctByLevel, f.level)!;
        const reflect = byLevel(skill.reflectByLevel, f.level) ?? 0;
        guards.set(uid, { reductionPct, reflect });
        events.push({ kind: 'pet-phong-thu', uid, slot, via: 'ky-nang', reductionPct, reflect, focus: f.focus });
      }
    }
  }

  // 5. Địch còn HP thi triển ý định đã khóa, theo ô địch trái → phải, vào ô ta đã khóa.
  for (const es of SLOTS) {
    if (!anyPetAlive()) break; // cả đội đã gục (Ô Gai hoặc đòn trước): không đánh thêm
    const e = enemies[es];
    if (e === null || e.hp <= 0) continue;
    if (e.intent.intentId === CHOANG_INTENT_ID) {
      events.push({ kind: 'dich-choang', enemySlot: es });
      continue;
    }
    const intent: IntentDef = data.intents[e.intent.intentId]!;
    const targets = intentSlots(e.intent);
    const area = intent.area ?? 'don';
    if (intent.power <= 0) events.push({ kind: 'dich-chuan-bi', enemySlot: es, intentId: intent.id });
    if (intent.power > 0) {
      const power = area === 'don' ? intent.power : Math.max(1, Math.floor((intent.power * AREA_PCT[area]) / 100));
      for (const target of targets) {
        if (e.hp <= 0) break; // phản đòn đã hạ địch giữa chừng
        const uid = slots[target];
        const f = uid === null ? undefined : own(fighters, uid);
        if (uid === null || f === undefined || f.hp <= 0) {
          events.push({ kind: 'truot', enemySlot: es, intentId: intent.id, slot: target });
          continue;
        }
        const guard = guards.get(uid);
        const reductionPct = guard?.reductionPct ?? 0;
        const damage = enemyDamage(power, reductionPct);
        f.hp = Math.max(0, f.hp - damage);
        events.push({
          kind: 'dich-danh', enemySlot: es, intentId: intent.id, uid, slot: target,
          power, reductionPct, damage, hp: f.hp,
        });
        if (reductionPct > 0 && intent.exposesOnBlocked !== undefined) {
          nextExposed.set(es, intent.exposesOnBlocked);
          events.push({ kind: 'hieu-ung', enemySlot: es, intentId: intent.id, effect: 'lo-diem-yeu', pct: intent.exposesOnBlocked });
        }
        if (f.hp <= 0) {
          events.push({ kind: 'pet-guc', uid, slot: target });
        } else if (guard !== undefined && guard.reflect > 0) {
          e.hp = Math.max(0, e.hp - guard.reflect);
          events.push({ kind: 'phan-don', enemySlot: es, uid, slot: target, damage: guard.reflect, enemyHp: e.hp });
          if (e.hp <= 0) events.push({ kind: 'dich-guc', enemySlot: es });
          else checkPhase(es);
        }
      }
    }
    if (e.hp <= 0) continue;
    if (intent.effect === 'player-damage-50-next-round') {
      nextPlayerDamage.set(es, 50);
      events.push({ kind: 'hieu-ung', enemySlot: es, intentId: intent.id, effect: 'giam-sat-thuong-nguoi-choi', pct: 50 });
    } else if (intent.effect === 'o-gai') {
      for (const target of targets) {
        spikes[target] = SPIKE_ROUNDS;
        events.push({ kind: 'o-gai-dat', enemySlot: es, slot: target, rounds: SPIKE_ROUNDS });
      }
    }
  }

  // 6. Kết vòng: thắng trước thua.
  const base = { encounterId: battle.encounterId, spikes };
  if (!anyEnemyAlive()) {
    events.push({ kind: 'thang' });
    return { ok: true, battle: { ...base, round: battle.round, phase: 'thang', slots, fighters, enemies }, events };
  }
  if (!anyPetAlive()) {
    events.push({ kind: 'thua' });
    return { ok: true, battle: { ...base, round: battle.round, phase: 'thua', slots, fighters, enemies }, events };
  }

  // 7. Hết hạn hiệu ứng của vòng này, công bố ý định mới cho từng địch còn HP (khóa ô nhắm).
  const round = battle.round + 1;
  for (const es of SLOTS) {
    const e = enemies[es];
    if (e === null || e.hp <= 0) continue;
    e.playerDamagePct = nextPlayerDamage.get(es) ?? 100;
    let exposed = nextExposed.get(es) ?? 100;
    if (e.armor !== undefined) {
      e.exposedRounds = broken.has(es) ? BREAK_EXPOSED_ROUNDS : Math.max(0, (e.exposedRounds ?? 0) - 1);
      if (e.exposedRounds > 0) exposed = Math.max(exposed, BREAK_EXPOSED_PCT);
    }
    e.exposedPct = exposed;

    // Vòng có đổi giai đoạn kết thúc với giáp đầy (T-154, PM chốt cách 2, M6 §3.7): đòn khắc hệ sau lúc đổi giai đoạn
    // có trừ hay làm vỡ giáp thì cuối vòng giáp vẫn đặt lại giá trị khai báo. Không phát sự kiện mới: lớp hiển thị đọc
    // `armor` từ trạng thái. Lộ ×150 của lần vỡ (ở trên) vẫn giữ.
    if (shifted.has(es)) e.armor = defs[es]!.armor ?? 0;

    const loop = loopOf(defs[es]!, e);
    if (!shifted.has(es)) e.loopIndex = (e.loopIndex + 1) % loop.length;
    const nextIntent = own(data.intents, loop[e.loopIndex]!);
    if (nextIntent === undefined) return fail(`Ý định "${loop[e.loopIndex]}" không có trong dữ liệu.`);
    // Vỡ giáp: bỏ ý định kế tiếp, thay bằng choáng (M6 §3.7). Vỡ giáp và đổi giai đoạn cùng vòng (T-147 G2):
    // đổi giai đoạn thắng, không choáng; ý định công bố là ý định đầu giai đoạn 2. Phần ×150 trong 2 vòng vẫn giữ (ở trên).
    const announced: BattleIntent = broken.has(es) && !shifted.has(es)
      ? { intentId: CHOANG_INTENT_ID, targetSlot: null }
      : announceIntent(slots, fighters, nextIntent);
    e.intent = announced;
    events.push({
      kind: 'y-dinh-moi', enemySlot: es, round, intentId: announced.intentId, targetSlot: announced.targetSlot,
      ...(announced.targetSlots === undefined ? {} : { targetSlots: announced.targetSlots }),
      loopIndex: e.loopIndex,
    });
  }
  return { ok: true, battle: { ...base, round, phase: 'lap-lenh', slots, fighters, enemies }, events };
}
