import { byLevel, petDamage } from '../core/combat/formulas';
import type { Fighter } from '../core/combat/types';
import { elementBeats } from '../core/data/elements';
import { ENCOUNTERS } from '../core/data/encounters';
import { GAME_DATA } from '../core/data/game-data';
import { CHOANG_INTENT_ID, INTENTS } from '../core/data/intents';
import { SKILLS } from '../core/data/skills';
import { SPECIES } from '../core/data/species';
import type { PetUid } from '../core/ids';
import { commandError, DUEL_RULES } from '../core/duel';
import type { DuelCommand, DuelFoe, DuelState } from '../core/duel';
import type { Beat } from '../game/duel-playback';
import { ELEMENT_LABEL, elementOf } from './battle-model';

// T-159. Phần thuần của màn trận 1v1: đổi trạng thái thành chữ và hàng chọn. Không đụng DOM.

const HANG_ONLY: ReadonlySet<string> = new Set(['loi-gai', 'me-re-nguoc']);
export const speciesName = (id: string): string => SPECIES[id]?.name ?? id;
export const foeName = (f: DuelFoe): string =>
  f.variant === 'nhiem-gai' && !HANG_ONLY.has(f.speciesId) ? `${speciesName(f.speciesId)} Nhiễm Gai` : speciesName(f.speciesId);
export const fighterOf = (d: DuelState, uid: PetUid): Fighter | undefined => (Object.hasOwn(d.fighters, uid) ? d.fighters[uid] : undefined);
export const petNameOf = (d: DuelState, uid: PetUid): string => speciesName(fighterOf(d, uid)?.speciesId ?? uid);
export const foeOf = (d: DuelState): DuelFoe => d.foes[d.foeIndex]!;
/** Nhãn hệ, chỉ hiện ở trận có luật khắc hệ (trong hang). */
export function elementLabel(d: DuelState, speciesId: string): string | null {
  if (ENCOUNTERS[d.encounterId]?.elementCounter !== true) return null;
  const e = elementOf(speciesId);
  return e ? ELEMENT_LABEL[e] : null;
}
export const beatsFoe = (d: DuelState, uid: PetUid): boolean =>
  ENCOUNTERS[d.encounterId]?.elementCounter === true && elementBeats(elementOf(fighterOf(d, uid)?.speciesId ?? ''), elementOf(foeOf(d).speciesId));
/** Tên địch của cả trận, không lặp. */
export function foesTitleOf(d: DuelState): string {
  const names = [...new Set(d.foes.map(foeName))];
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} và ${names[names.length - 1]}`;
}

/** Tên chiêu của địch trong 1v1: gai rải cả sân nên không gọi theo ô. */
const moveName = (intentId: string): string => (/^gai-o-/.test(intentId) ? 'Rải Gai' : (INTENTS[intentId]?.name ?? intentId));

export interface IntentText { lead: string; name: string; tail: string; danger: boolean; note: string | null }
/** Đòn địch đã báo cho lượt này. */
export function intentText(d: DuelState): IntentText {
  const foe = foeOf(d);
  const it = INTENTS[foe.intentId];
  if (foe.intentId === CHOANG_INTENT_ID || !it) return { lead: 'Đang ', name: 'choáng', tail: ', lượt này không đánh', danger: false, note: null };
  const name = moveName(it.id);
  if (it.power > 0) {
    const extra = [
      (it.area ?? 'don') === 'don' ? '' : 'chạm cả pet trên ghế', it.effect === 'o-gai' ? 'rải gai' : '',
    ].filter(Boolean);
    return {
      lead: 'Sắp dùng ', name, tail: `, sát thương ${it.power}${extra.length ? `, ${extra.join(', ')}` : ''}`, danger: true,
      note: it.exposesOnBlocked === undefined ? null : 'Đỡ được đòn này thì địch lộ điểm yếu',
    };
  }
  if (it.effect === 'o-gai') {
    return { lead: 'Sắp dùng ', name, tail: ', không đánh', danger: true, note: `Pet đổi vào sân có gai mất ${DUEL_RULES.spikeEntryPct}% HP` };
  }
  if (it.effect === 'player-damage-50-next-round') return { lead: 'Sắp dùng ', name, tail: ', không đánh', danger: false, note: 'Lượt sau đòn của bạn giảm nửa' };
  return { lead: 'Đang ', name, tail: ', lượt này không đánh', danger: false, note: null };
}

/** Trạng thái đang có của hai bên, thành nhãn ngắn. */
export function foeChips(d: DuelState): string[] {
  const f = foeOf(d);
  const out: string[] = [];
  if (f.exposedPct > 100) out.push(`Lộ điểm yếu: nhận ${f.exposedPct}%`);
  if (f.playerDamagePct < 100) out.push(`Xòe tán: đòn của bạn còn ${f.playerDamagePct}%`);
  if (f.phase === 2) out.push('Giai đoạn 2');
  return out;
}

export interface MoveRow { cmd: DuelCommand; icon: 'danh' | 'ky-nang' | 'thu'; name: string; note: string; value: string; error: string | null }
export function moveRows(d: DuelState): MoveRow[] {
  const f = fighterOf(d, d.active);
  const sp = f ? SPECIES[f.speciesId] : undefined;
  if (!f || !sp) return [];
  const foe = foeOf(d);
  const counter = beatsFoe(d, d.active);
  const dmg = (power: number): number => {
    const n = petDamage(power, foe.exposedPct, foe.playerDamagePct);
    return counter ? Math.floor((n * DUEL_RULES.elementPct) / 100) : n;
  };
  const row = (r: Omit<MoveRow, 'error'>): MoveRow => ({ ...r, error: commandError(d, r.cmd, GAME_DATA) });
  const rows = [row({ cmd: { kind: 'danh-thuong' }, icon: 'danh', name: 'Đánh thường', note: counter ? 'Khắc hệ. Thêm 1 Tập trung' : 'Thêm 1 Tập trung', value: `${dmg(sp.basicPower)}` })];
  const skill = sp.skillId ? SKILLS[sp.skillId] : undefined;
  if (skill) {
    const cost = `Tốn ${skill.focusCost} Tập trung`;
    if (skill.kind === 'damage') {
      rows.push(row({ cmd: { kind: 'ky-nang' }, icon: 'ky-nang', name: skill.name, note: counter ? `Khắc hệ. ${cost}` : cost, value: `${dmg(byLevel(skill.powerByLevel, f.level) ?? 0)}` }));
    } else {
      const reflect = byLevel(skill.reflectByLevel, f.level) ?? 0;
      const cut = byLevel(skill.reductionPctByLevel, f.level) ?? 0;
      rows.push(row({ cmd: { kind: 'ky-nang' }, icon: 'ky-nang', name: skill.name, note: `Đỡ ${cut}%${reflect ? `, phản ${reflect}` : ''}. ${cost}`, value: `${cut}%` }));
    }
  }
  rows.push(row({ cmd: { kind: 'phong-thu' }, icon: 'thu', name: 'Phòng thủ', note: `Giảm ${DUEL_RULES.guardPct}% sát thương lượt này`, value: `${DUEL_RULES.guardPct}%` }));
  return rows;
}

export interface TeamRow { uid: PetUid; speciesId: string; name: string; note: string; hp: number; maxHp: number; cmd: DuelCommand; error: string | null }
export function teamRows(d: DuelState): TeamRow[] {
  const free = d.phase === 'chon-pet' ? DUEL_RULES.freeReplacement : !DUEL_RULES.swapCostsTurn;
  return d.team.flatMap((uid) => {
    const f = fighterOf(d, uid);
    if (!f) return [];
    const cmd: DuelCommand = { kind: 'doi-pet', uid };
    const error = commandError(d, cmd, GAME_DATA);
    const note = f.hp <= 0 ? 'Đã gục' : uid === d.active ? 'Đang đấu'
      : [free ? 'Vào sân, không mất lượt' : 'Đổi vào, mất lượt này', beatsFoe(d, uid) ? 'khắc hệ địch' : ''].filter(Boolean).join(', ');
    return [{ uid, speciesId: f.speciesId, name: speciesName(f.speciesId), note, hp: f.hp, maxHp: f.maxHp, cmd, error }];
  });
}

/** Câu trên băng giữa màn khi diễn một nhịp: [trước, tên nhấn mạnh, sau]; null thì ẩn băng. */
export function beatText(beat: Beat, d: DuelState): [string, string, string] | null {
  const e = beat.main;
  const name = 'foeIndex' in e && d.foes[e.foeIndex] ? foeName(d.foes[e.foeIndex]!) : '';
  const foe = name === petNameOf(d, d.active) ? `${name} đối thủ` : name; // hai bên cùng loài thì phân biệt
  switch (e.kind) {
    case 'pet-danh': return [`${petNameOf(d, e.uid)} dùng `, e.via === 'ky-nang' ? skillName(d, e.uid) : 'Đánh thường', ''];
    case 'pet-phong-thu': return [`${petNameOf(d, e.uid)} dùng `, e.via === 'ky-nang' ? skillName(d, e.uid) : 'Phòng thủ', ''];
    case 'doi-pet': return [e.reason === 'lenh' ? 'Đổi sang ' : 'Tới lượt ', petNameOf(d, e.toUid), e.reason === 'lenh' && DUEL_RULES.swapCostsTurn ? ', mất lượt này' : ''];
    case 'dich-danh':
    case 'dich-chuan-bi': return [`${foe} dùng `, moveName(e.intentId), ''];
    case 'dich-choang': return [`${foe} đang `, 'choáng', ', bỏ lượt'];
    case 'phan-don': return ['Vỏ Xoắn ', 'phản đòn', ''];
    case 'gai-dam': return [`${petNameOf(d, e.uid)} dẫm phải `, 'gai', ''];
    case 'doi-giai-doan': return [`${foe} `, 'nổi giận', ', giáp mọc lại'];
    case 'pet-guc': return ['', petNameOf(d, e.uid), ' đã gục'];
    case 'dich-guc': return ['', foe, ' đã gục'];
    case 'dich-vao': return ['', foe, ' xông ra'];
    default: return null;
  }
}
const skillName = (d: DuelState, uid: PetUid): string => SKILLS[SPECIES[fighterOf(d, uid)?.speciesId ?? '']?.skillId ?? '']?.name ?? 'Kỹ năng';
