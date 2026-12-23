import { GAME_DATA } from '../../src/core/combat';
import type { CombatPet } from '../../src/core/combat';
import type { GameData } from '../../src/core/data/game-data';
import { commandError, createDuel, resolveTurn } from '../../src/core/duel';
import type { DuelCommand, DuelState } from '../../src/core/duel';

export const pet = (speciesId: string, level = 1, hp?: number): CombatPet =>
  ({ uid: speciesId, speciesId, level, hp: hp ?? GAME_DATA.species[speciesId]!.hpByLevel[level - 1]! });

/** Dữ liệu với HP từng địch của một điểm gặp nhân theo phần trăm (để dò cân bằng). */
export function scaled(id: string, pct: number, d: GameData = GAME_DATA): GameData {
  const e = structuredClone(d.encounters[id]!);
  const k = (n: number): number => Math.max(1, Math.round((n * pct) / 100));
  e.enemyHp = k(e.enemyHp);
  e.enemies?.forEach((x) => { if (x) x.hp = k(x.hp); });
  return { ...d, encounters: { ...d.encounters, [id]: e } };
}

export function begin(id: string, team: CombatPet[], d: GameData = GAME_DATA): DuelState {
  const r = createDuel(d.encounters[id]!, team, d);
  if (!r.ok) throw new Error(r.reason);
  return r.duel;
}

export const commands = (s: DuelState, d: GameData): DuelCommand[] =>
  ([{ kind: 'danh-thuong' }, { kind: 'ky-nang' }, { kind: 'phong-thu' }, ...s.team.map((uid) => ({ kind: 'doi-pet' as const, uid }))] as DuelCommand[])
    .filter((c) => commandError(s, c, d) === null);

const step = (s: DuelState, command: DuelCommand, d: GameData): DuelState => {
  const r = resolveTurn(s, { turn: s.turn, command }, d);
  if (!r.ok) throw new Error(r.reason);
  return r.duel;
};

/** Điểm thế trận: tỉ lệ HP hai bên, cộng số pet còn đứng; thắng/thua áp đảo. */
function score(s: DuelState): number {
  if (s.phase === 'thang') return 1e6 - s.turn * 100 + hpLeft(s);
  if (s.phase === 'thua') return -1e6 + s.turn;
  const foe = s.foes.reduce((a, f) => a + f.hp, 0);
  const alive = Object.values(s.fighters).filter((f) => f.hp > 0).length;
  const focus = Object.values(s.fighters).reduce((a, f) => a + (f.hp > 0 ? f.focus : 0), 0);
  return hpLeft(s) - foe * 1.4 + alive * 12 + focus * 1.5;
}
const hpLeft = (s: DuelState): number => Object.values(s.fighters).reduce((a, f) => a + f.hp, 0);

function look(s: DuelState, depth: number, d: GameData): number {
  if (depth === 0 || s.phase === 'thang' || s.phase === 'thua') return score(s);
  return Math.max(...commands(s, d).map((c) => look(step(s, c, d), depth - 1, d)));
}

export type Policy = (s: DuelState, d: GameData) => DuelCommand;
/** Người chơi tính trước ba lệnh. */
export const thinker: Policy = (s, d) => {
  let best: DuelCommand | null = null;
  let top = -Infinity;
  for (const c of commands(s, d)) {
    const v = look(step(s, c, d), 2, d);
    if (v > top) { top = v; best = c; }
  }
  return best!;
};
/** Chỉ đánh: có Tập trung thì dùng kỹ năng gây sát thương, pet gục thì đưa pet kế vào. Không đổi, không thủ. */
export const masher: Policy = (s, d) => {
  const all = commands(s, d);
  if (s.phase === 'chon-pet') return all[0]!;
  const sk = d.skills[d.species[s.fighters[s.active]!.speciesId]!.skillId!]!;
  return all.find((c) => c.kind === 'ky-nang' && sk.kind === 'damage') ?? { kind: 'danh-thuong' };
};

export interface RunResult { win: boolean; turns: number; hpPct: number; fallen: number; swaps: number }
export function run(id: string, team: CombatPet[], policy: Policy, d: GameData = GAME_DATA, limit = 120): RunResult {
  let s = begin(id, team, d);
  let swaps = 0;
  while (s.phase !== 'thang' && s.phase !== 'thua' && s.turn <= limit) {
    const c = policy(s, d);
    if (c.kind === 'doi-pet' && s.phase === 'lap-lenh') swaps++;
    s = step(s, c, d);
  }
  const fs = Object.values(s.fighters);
  return {
    win: s.phase === 'thang', turns: s.turn - 1, swaps, fallen: fs.filter((f) => f.hp <= 0).length,
    hpPct: Math.round((100 * hpLeft(s)) / fs.reduce((a, f) => a + f.maxHp, 0)),
  };
}
