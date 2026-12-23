import { byLevel, enemyDamage, own, petDamage } from '../combat/formulas';
import type { Fighter } from '../combat/types';
import { elementBeats } from '../data/elements';
import type { GameData } from '../data/game-data';
import { CHOANG_INTENT_ID } from '../data/intents';
import type { EncounterDef, EncounterEnemyDef } from '../data/types';
import type { PetUid } from '../ids';
import { foeDefsOf } from './create';
import { DUEL_RULES } from './rules';
import type { DuelRules } from './rules';
import type { DuelCommand, DuelEvent, DuelFoe, DuelPlan, DuelResult, DuelState } from './types';

const loopOf = (def: EncounterEnemyDef, foe: DuelFoe): readonly string[] =>
  foe.phase === 2 && def.phase2IntentLoop !== undefined ? def.phase2IntentLoop : def.intentLoop;

function cloneDuel(duel: DuelState): DuelState {
  const fighters: Record<PetUid, Fighter> = {};
  for (const uid of Object.keys(duel.fighters)) {
    Object.defineProperty(fighters, uid, {
      value: { ...duel.fighters[uid]! }, writable: true, enumerable: true, configurable: true,
    });
  }
  return { ...duel, team: [...duel.team], fighters, foes: duel.foes.map((f) => ({ ...f })) };
}

/** Các pet đổi vào được: trong đội, còn HP, không phải pet đang đứng sân. */
export function swapTargets(duel: DuelState): PetUid[] {
  return duel.team.filter((uid) => uid !== duel.active && (own(duel.fighters, uid)?.hp ?? 0) > 0);
}

/** Lý do không nhận lệnh, hoặc null. Giao diện dùng để khóa nút. */
export function commandError(duel: DuelState, cmd: DuelCommand, data: GameData): string | null {
  if (duel.phase === 'thang' || duel.phase === 'thua') return 'Trận đã kết thúc, không nhận thêm lệnh.';
  if (duel.phase === 'chon-pet' && cmd.kind !== 'doi-pet') return 'Pet đang đấu đã gục. Hãy chọn pet khác vào sân.';
  const f = own(duel.fighters, duel.active);
  if (f === undefined) return `Pet "${duel.active}" thiếu dữ liệu trận.`;
  const sp = own(data.species, f.speciesId);
  if (sp === undefined) return `Loài "${f.speciesId}" không có trong dữ liệu.`;
  switch (cmd.kind) {
    case 'danh-thuong':
    case 'phong-thu':
      return null;
    case 'ky-nang': {
      const skill = sp.skillId === undefined ? undefined : own(data.skills, sp.skillId);
      if (skill === undefined) return 'Pet này chưa có kỹ năng.';
      const table = skill.kind === 'damage' ? skill.powerByLevel : skill.reductionPctByLevel;
      if (byLevel(table, f.level) === undefined) return `Kỹ năng "${skill.id}" thiếu số liệu theo cấp.`;
      return f.focus < skill.focusCost ? 'Chưa đủ Tập trung để dùng kỹ năng.' : null;
    }
    case 'doi-pet': {
      if (cmd.uid === duel.active) return 'Pet này đang đứng sân.';
      if (!duel.team.includes(cmd.uid)) return 'Pet này không có trong đội.';
      return swapTargets(duel).includes(cmd.uid) ? null : 'Pet này đã gục.';
    }
    default:
      return 'Lệnh không hợp lệ.';
  }
}

/**
 * Giải quyết một lệnh của trận 1v1. Hàm thuần, không dùng rng, không đổi đầu vào.
 * Thứ tự một lượt: đổi pet (gai đâm pet vừa vào) hoặc lệnh của pet → địch còn HP ra đòn đã báo → gai bớt một lượt →
 * thắng/thua/chọn pet thay → báo ý định mới. Hạ được địch thì địch kế vào sân, không đánh trong lượt đó.
 */
export function resolveTurn(duel: DuelState, plan: DuelPlan, data: GameData, rules: DuelRules = DUEL_RULES): DuelResult {
  const fail = (reason: string): DuelResult => ({ ok: false, reason });
  if (plan.turn !== duel.turn) return fail(`Lệnh thuộc lượt ${plan.turn} nhưng trận đang ở lượt ${duel.turn}.`);
  const enc: EncounterDef | undefined = own(data.encounters, duel.encounterId);
  if (enc === undefined) return fail(`Điểm gặp "${duel.encounterId}" không có trong dữ liệu.`);
  const def = foeDefsOf(enc)[duel.foeIndex];
  const current = duel.foes[duel.foeIndex];
  if (def === undefined || current === undefined) return fail('Địch đang đấu không có trong dữ liệu điểm gặp.');
  if (current.intentId !== CHOANG_INTENT_ID && own(data.intents, current.intentId) === undefined) {
    return fail(`Ý định "${current.intentId}" không có trong dữ liệu.`);
  }
  const error = commandError(duel, plan.command, data);
  if (error !== null) return fail(error);

  const next = cloneDuel(duel);
  next.turn += 1;
  const events: DuelEvent[] = [];
  const cmd = plan.command;
  const replacing = duel.phase === 'chon-pet';
  const foeIndex = next.foeIndex;
  const foe = next.foes[foeIndex]!;
  const active = (): Fighter => own(next.fighters, next.active)!;
  const bench = (): PetUid[] => swapTargets(next);

  let guard: { reductionPct: number; reflect: number } | null = null;
  let broken = false; // vỡ giáp lượt này: lộ điểm yếu từ lượt sau, choáng nếu không đổi giai đoạn
  let shifted = false; // đổi giai đoạn lượt này: chu kỳ ý định mới bắt đầu từ đầu
  let nextPlayerDamage = 100;
  let nextExposed = 100;
  let spikesPlaced = false;

  const checkPhase = (): void => {
    if (foe.hp <= 0 || foe.phase !== 1 || foe.hp * 100 > foe.maxHp * rules.phaseHpPct) return;
    foe.phase = 2;
    foe.armor = def.armor ?? 0;
    shifted = true;
    events.push({ kind: 'doi-giai-doan', foeIndex, armor: foe.armor });
  };

  const enter = (uid: PetUid): void => {
    events.push({ kind: 'doi-pet', fromUid: next.active, toUid: uid, reason: replacing ? 'thay-pet-guc' : 'lenh' });
    next.active = uid;
    if (next.spikes <= 0) return;
    const f = active();
    const damage = Math.max(1, Math.floor((f.maxHp * rules.spikeEntryPct) / 100));
    f.hp = Math.max(0, f.hp - damage);
    events.push({ kind: 'gai-dam', uid, damage, hp: f.hp });
    if (f.hp <= 0) events.push({ kind: 'pet-guc', uid });
  };

  const strike = (via: 'danh-thuong' | 'ky-nang', power: number): void => {
    const f = active();
    const counter = enc.elementCounter === true
      && elementBeats(own(data.species, f.speciesId)?.element, own(data.species, foe.speciesId)?.element);
    let damage = petDamage(power, foe.exposedPct, foe.playerDamagePct);
    if (counter) damage = Math.floor((damage * rules.elementPct) / 100);
    foe.hp = Math.max(0, foe.hp - damage);
    events.push({ kind: 'pet-danh', uid: next.active, foeIndex, via, damage, foeHp: foe.hp, focus: f.focus, elementCounter: counter });
    if (foe.hp <= 0) { events.push({ kind: 'dich-guc', foeIndex }); return; }
    if (counter && foe.armor !== undefined && foe.armor > 0) {
      foe.armor -= 1;
      events.push({ kind: 'mat-giap', foeIndex, armor: foe.armor });
      if (foe.armor === 0) { broken = true; events.push({ kind: 'vo-giap', foeIndex }); }
    }
    checkPhase();
  };

  const foeActs = (): void => {
    if (foe.intentId === CHOANG_INTENT_ID) { events.push({ kind: 'dich-choang', foeIndex }); return; }
    const intent = own(data.intents, foe.intentId)!;
    const area = intent.area ?? 'don';
    if (intent.power <= 0) events.push({ kind: 'dich-chuan-bi', foeIndex, intentId: intent.id });
    else {
      const uid = next.active;
      const f = active();
      const reductionPct = guard?.reductionPct ?? 0;
      const damage = enemyDamage(intent.power, reductionPct);
      f.hp = Math.max(0, f.hp - damage);
      events.push({ kind: 'dich-danh', foeIndex, intentId: intent.id, uid, reductionPct, damage, hp: f.hp });
      const splash = Math.floor((intent.power * rules.benchSplashPct[area]) / 100);
      if (splash > 0) {
        for (const b of bench().slice(0, rules.benchSplashCount[area])) {
          const bf = own(next.fighters, b)!;
          const dealt = Math.min(splash, bf.hp - 1); // không hạ gục pet trên ghế
          if (dealt <= 0) continue;
          bf.hp -= dealt;
          events.push({ kind: 'cham-ghe', foeIndex, intentId: intent.id, uid: b, damage: dealt, hp: bf.hp });
        }
      }
      if (reductionPct > 0 && intent.exposesOnBlocked !== undefined) {
        nextExposed = intent.exposesOnBlocked;
        events.push({ kind: 'hieu-ung', foeIndex, effect: 'lo-diem-yeu', pct: nextExposed });
      }
      if (f.hp <= 0) events.push({ kind: 'pet-guc', uid });
      else if (guard !== null && guard.reflect > 0) {
        foe.hp = Math.max(0, foe.hp - guard.reflect);
        events.push({ kind: 'phan-don', foeIndex, uid, damage: guard.reflect, foeHp: foe.hp });
        if (foe.hp <= 0) { events.push({ kind: 'dich-guc', foeIndex }); return; }
        checkPhase();
      }
    }
    if (intent.effect === 'player-damage-50-next-round') {
      nextPlayerDamage = 50;
      events.push({ kind: 'hieu-ung', foeIndex, effect: 'giam-sat-thuong-nguoi-choi', pct: 50 });
    } else if (intent.effect === 'o-gai') {
      next.spikes = rules.spikeTurns;
      spikesPlaced = true;
      events.push({ kind: 'gai-dat', turns: next.spikes });
    }
  };

  // Pet gục hoặc đứng: xác định bước kế khi trận chưa thắng.
  const settlePets = (): void => {
    if (active().hp > 0) next.phase = 'lap-lenh';
    else if (bench().length > 0) next.phase = 'chon-pet';
    else { next.phase = 'thua'; events.push({ kind: 'thua' }); }
  };
  const done = (): DuelResult => ({ ok: true, duel: next, events });

  // 1. Lệnh của người chơi.
  if (cmd.kind === 'doi-pet') {
    enter(cmd.uid);
    // Không mất lượt: ý định đã báo giữ nguyên, chờ lệnh của pet vừa vào.
    if (replacing ? rules.freeReplacement : !rules.swapCostsTurn) { settlePets(); return done(); }
  } else if (cmd.kind === 'phong-thu') {
    guard = { reductionPct: rules.guardPct, reflect: 0 };
    events.push({ kind: 'pet-phong-thu', uid: next.active, via: 'phong-thu', ...guard, focus: active().focus });
  } else {
    const f = active();
    const sp = own(data.species, f.speciesId)!;
    if (cmd.kind === 'danh-thuong') {
      f.focus = Math.min(2, f.focus + 1) as Fighter['focus'];
      strike('danh-thuong', sp.basicPower);
    } else {
      const skill = own(data.skills, sp.skillId!)!;
      f.focus = (f.focus - skill.focusCost) as Fighter['focus'];
      if (skill.kind === 'damage') strike('ky-nang', byLevel(skill.powerByLevel, f.level)!);
      else {
        guard = { reductionPct: byLevel(skill.reductionPctByLevel, f.level)!, reflect: byLevel(skill.reflectByLevel, f.level) ?? 0 };
        events.push({ kind: 'pet-phong-thu', uid: next.active, via: 'ky-nang', ...guard, focus: f.focus });
      }
    }
  }

  // 2. Địch ra đòn đã báo vào pet đang đứng sân. Pet vừa vào đã gục vì gai thì địch không đánh.
  if (foe.hp > 0 && active().hp > 0) foeActs();

  // 3. Gai bớt một lượt (gai vừa đặt lượt này thì chưa).
  if (next.spikes > 0 && !spikesPlaced) {
    next.spikes -= 1;
    if (next.spikes === 0) events.push({ kind: 'gai-het' });
  }

  // 4. Địch gục: hết địch là thắng; còn thì địch kế vào sân với ý định đầu chu kỳ (đã đặt lúc dựng trận).
  if (foe.hp <= 0) {
    if (foeIndex + 1 >= next.foes.length) { next.phase = 'thang'; events.push({ kind: 'thang' }); return done(); }
    next.foeIndex += 1;
    events.push({ kind: 'dich-vao', foeIndex: next.foeIndex });
    events.push({ kind: 'y-dinh-moi', foeIndex: next.foeIndex, intentId: next.foes[next.foeIndex]!.intentId });
    settlePets();
    return done();
  }

  // 5. Báo ý định mới. Đổi giai đoạn thắng choáng, giáp về giá trị khai báo (M6 §3.7, T-147 G2, T-154).
  foe.playerDamagePct = nextPlayerDamage;
  foe.exposedTurns = broken ? rules.breakExposedTurns : Math.max(0, foe.exposedTurns - 1);
  foe.exposedPct = foe.exposedTurns > 0 ? Math.max(nextExposed, rules.breakExposedPct) : nextExposed;
  if (shifted) foe.armor = def.armor ?? 0;
  settlePets();
  if (next.phase === 'thua') return done();
  const loop = loopOf(def, foe);
  foe.loopIndex = shifted ? 0 : (foe.loopIndex + 1) % loop.length;
  foe.intentId = broken && !shifted ? CHOANG_INTENT_ID : loop[foe.loopIndex]!;
  events.push({ kind: 'y-dinh-moi', foeIndex, intentId: foe.intentId });
  return done();
}
