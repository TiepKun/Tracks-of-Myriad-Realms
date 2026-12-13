import { createHash } from 'node:crypto';
import { createBattle, GAME_DATA, resolveRound } from '../../src/core/combat';
import type { BattleEvent, CombatPet, PetCommand } from '../../src/core/combat';
import { ENCOUNTERS } from '../../src/core/data/encounters';
import { CU_LA_BAN_THU } from '../fixtures/encounters';

// T-134. Kịch bản tất định chạy trên các điểm gặp M1–M5 bằng API chung của cả bản cũ lẫn bản mới
// (createBattle/resolveRound, slots, fighters, round, phase). Bản vàng ghi chuỗi sự kiện của bản cũ.

type Party = [CombatPet | null, CombatPet | null, CombatPet | null];
const hp = (id: string, level: number): number => GAME_DATA.species[id]!.hpByLevel[level - 1]!;
const p = (uid: string, speciesId: string, level = 1, health?: number): CombatPet => ({ uid, speciesId, level, hp: health ?? hp(speciesId, level) });

const PARTIES: Record<string, () => Party> = {
  'nam-o-lv1': () => [p('a', 'nam-o'), null, null],
  'nam-o-lv2': () => [p('a', 'nam-o', 2), null, null],
  'bo-den': () => [null, p('a', 'bo-den'), null],
  'oc': () => [null, null, p('a', 'oc-bac-thang')],
  'trio': () => [p('a', 'nam-o'), p('b', 'bo-den'), p('c', 'oc-bac-thang')],
  'trio-yeu': () => [p('a', 'nam-o', 1, 9), p('b', 'bo-den', 1, 5), p('c', 'oc-bac-thang', 1, 12)],
};

type Strategy = (round: number, uid: string, focus: number, slotOf: number, alive: number) => PetCommand;
const STRATEGIES: Record<string, Strategy> = {
  'danh': () => ({ kind: 'danh-thuong' }),
  'thu': () => ({ kind: 'phong-thu' }),
  'xen-ke': (r, _u, focus) => (r % 3 === 0 ? { kind: 'phong-thu' } : focus >= 1 && r % 2 === 0 ? { kind: 'ky-nang' } : { kind: 'danh-thuong' }),
  'ky-nang': (_r, _u, focus) => (focus >= 1 ? { kind: 'ky-nang' } : { kind: 'danh-thuong' }),
  'doi-cho': (r, uid, _f, slotOf, alive) => (r % 2 === 1 && uid === 'a' && alive >= 2 && slotOf !== 1 ? { kind: 'doi-cho', withSlot: 1 } : { kind: 'danh-thuong' }),
};

export interface ScenarioResult { name: string; phase: string; round: number; hp: Record<string, number>; events: BattleEvent[][] }

export function runScenarios(): ScenarioResult[] {
  const data = { ...GAME_DATA, encounters: { ...GAME_DATA.encounters, [CU_LA_BAN_THU.id]: CU_LA_BAN_THU } };
  const encounters = ['gap-nam-o', 'gap-cu-la-ban', 'gap-oc', 'cu-la-ban-thu'];
  const out: ScenarioResult[] = [];
  for (const encId of encounters) {
    for (const [pn, mk] of Object.entries(PARTIES)) {
      for (const [sn, strat] of Object.entries(STRATEGIES)) {
        const enc = encId === 'cu-la-ban-thu' ? CU_LA_BAN_THU : ENCOUNTERS[encId]!;
        const made = createBattle(enc, mk(), data);
        const name = `${encId}/${pn}/${sn}`;
        if (!made.ok) { out.push({ name, phase: `loi:${made.reason}`, round: 0, hp: {}, events: [] }); continue; }
        let b = made.battle;
        const rounds: BattleEvent[][] = [];
        for (let i = 0; i < 40 && b.phase === 'lap-lenh'; i++) {
          const alive = b.slots.filter((u) => u !== null && b.fighters[u]!.hp > 0).length;
          const commands: Record<string, PetCommand> = {};
          for (let s = 0; s < 3; s++) {
            const uid = b.slots[s];
            if (uid === null || uid === undefined || b.fighters[uid]!.hp <= 0) continue;
            commands[uid] = strat(b.round, uid, b.fighters[uid]!.focus, s, alive);
          }
          const r = resolveRound(b, { round: b.round, commands }, data);
          if (!r.ok) { rounds.push([{ kind: 'loi', reason: r.reason } as never]); break; }
          rounds.push(r.events);
          b = r.battle;
        }
        const hpOf: Record<string, number> = {};
        for (const [u, f] of Object.entries(b.fighters)) hpOf[u] = f.hp;
        out.push({ name, phase: b.phase, round: b.round, hp: hpOf, events: rounds });
      }
    }
  }
  return out;
}

const canon = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(canon);
  if (typeof v === 'object' && v !== null) {
    const o: Record<string, unknown> = {};
    for (const k of Object.keys(v).sort()) {
      if (k === 'enemySlot') continue; // trường mới của T-134; mọi thứ khác phải giữ nguyên
      o[k] = canon((v as Record<string, unknown>)[k]);
    }
    return o;
  }
  return v;
};

/** Bản tóm tắt gọn của từng kịch bản: trạng thái cuối và băm của toàn bộ chuỗi sự kiện (bỏ `enemySlot`). */
export function digestScenarios(): Array<{ name: string; phase: string; round: number; hp: Record<string, number>; events: number; hash: string }> {
  return runScenarios().map((r) => ({
    name: r.name, phase: r.phase, round: r.round, hp: r.hp, events: r.events.flat().length,
    hash: createHash('sha1').update(JSON.stringify(canon(r.events))).digest('hex').slice(0, 16),
  }));
}
