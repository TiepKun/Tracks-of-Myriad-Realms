import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../../src/core/data/encounters';
import { GAME_DATA } from '../../src/core/data/game-data';
import { REGIONS } from '../../src/core/data/regions';
import { validateHunts } from '../../src/core/data/validate-data';
import { HUNTS } from '../../src/core/data/traces';
import { SPECIES } from '../../src/core/data/species';
import { clueView, encounterHighlighted } from '../../src/core/state/trace-clues';
import type { GameCommand, GameState } from '../../src/core/state/types';
import { commandFor, findInteractable } from '../../src/game/interact';
import { atStation, CLUE_1, CLUE_2, MO_RNG, RO_RNG, cx, rngFor, traceOf } from '../helpers/t078';
import { ok, run } from '../helpers/t039';

// Dữ liệu thật (GAME_DATA): Cú ở Bãi Đá Chỉ Phương.
const roll: GameCommand = { kind: 'RollTrace' };
const clue = (id: string): GameCommand => ({ kind: 'InspectTraceClue', clueId: id });
const start: GameCommand = { kind: 'StartEncounter', encounterId: 'gap-cu-la-ban' };
const real = { data: GAME_DATA };
const c = (n: number) => ({ ...real, rng: rngFor(n) });
const at = (s: GameState, regionId: string): GameState => ({ ...s, persistent: { ...s.persistent, regionId, checkpointId: regionId } });

describe('T-079 dấu vết với dữ liệu thật', () => {
  it('dữ liệu: Cú ở Bãi Đá, vật neo thật, validateHunts qua', () => {
    expect(ENCOUNTERS['gap-cu-la-ban']).toMatchObject({ regionId: 'bai-da-chi-phuong', anchorId: 'gap-cu-la-ban' });
    expect(validateHunts(HUNTS, SPECIES, ENCOUNTERS, REGIONS)).toEqual([]);
  });
  it('validateHunts bắt thiếu vật neo manh mối và điểm gặp', () => {
    const r = structuredClone(REGIONS);
    r['bai-da-chi-phuong']!.interactables = r['bai-da-chi-phuong']!.interactables.filter((i) => i.id !== 'cu-manh-moi-2' && i.id !== 'gap-cu-la-ban');
    const e = validateHunts(HUNTS, SPECIES, ENCOUNTERS, r).join('\n');
    expect(e).toContain('cu-manh-moi-2');
    expect(e).toContain('điểm gặp "gap-cu-la-ban"');
  });

  it('trước khi có trace: từ chối', () => {
    expect(run(at(atStation(1), 'bai-da-chi-phuong'), start, c(0)).ok).toBe(false);
  });

  it('dấu mờ: xem cả hai manh mối ở Bãi Đá rồi vào trận được; ở Lối Rễ thì không xem được', () => {
    let s = ok(atStation(1), roll, cx(GAME_DATA, MO_RNG)).state;
    expect(run(at(s, 'loi-re'), clue(CLUE_1), c(0)).ok).toBe(false);
    s = at(s, 'bai-da-chi-phuong');
    expect(run(s, start, c(0)).ok).toBe(false);
    s = ok(s, clue(CLUE_1), c(0)).state;
    expect(run(s, start, c(0)).ok).toBe(false);
    s = ok(s, clue(CLUE_2), c(0)).state;
    expect(traceOf(s)?.status).toBe('mo-diem-gap');
    expect(ok(s, start, c(0)).state.session.battle?.encounterId).toBe('gap-cu-la-ban');
    expect(run(at(s, 'loi-re'), start, c(0)).ok).toBe(false);
  });

  it('dấu rõ: vào trận ngay ở Bãi Đá', () => {
    const s = at(ok(atStation(1), roll, cx(GAME_DATA, RO_RNG)).state, 'bai-da-chi-phuong');
    expect(ok(s, start, c(0)).state.session.battle?.encounterId).toBe('gap-cu-la-ban');
  });
});

describe('T-079 hiển thị manh mối', () => {
  const bai = REGIONS['bai-da-chi-phuong']!;
  const i1 = bai.interactables.find((i) => i.id === 'cu-manh-moi-1')!;
  const fieldCtx = (s: GameState) => ({ ...s.persistent });
  it('ẩn khi chưa có dấu; mới khi dấu mờ; đã xem sau khi xem; dấu rõ không hiện manh mối', () => {
    const s0 = at(atStation(1), 'bai-da-chi-phuong');
    expect(clueView(s0.persistent.traces, i1.id)).toBe('an');
    expect(findInteractable(bai, { x: i1.x, z: i1.z }, [], undefined, fieldCtx(s0))).toBeNull();
    const mo = at(ok(atStation(1), roll, cx(GAME_DATA, MO_RNG)).state, 'bai-da-chi-phuong');
    expect(clueView(mo.persistent.traces, i1.id)).toBe('moi');
    expect(findInteractable(bai, { x: i1.x, z: i1.z }, [], undefined, fieldCtx(mo))?.hint).toBe('E · Xem manh mối');
    expect(commandFor(i1, fieldCtx(mo))).toEqual({ kind: 'InspectTraceClue', clueId: 'cu-manh-moi-1' });
    const seen = ok(mo, clue('cu-manh-moi-1'), c(0)).state;
    expect(clueView(seen.persistent.traces, i1.id)).toBe('da-xem');
    expect(findInteractable(bai, { x: i1.x, z: i1.z }, [], undefined, fieldCtx(seen))?.hint).toBe('E · Xem lại manh mối');
    const ro = at(ok(atStation(1), roll, cx(GAME_DATA, RO_RNG)).state, 'bai-da-chi-phuong');
    expect(clueView(ro.persistent.traces, i1.id)).toBe('an');
  });
  it('điểm gặp nổi bật khi dấu rõ hoặc đã xem đủ mờ; không khi chưa', () => {
    const e = 'gap-cu-la-ban';
    expect(encounterHighlighted([], e)).toBe(false);
    const mo = ok(atStation(1), roll, cx(GAME_DATA, MO_RNG)).state;
    expect(encounterHighlighted(mo.persistent.traces, e)).toBe(false);
    const ro = ok(atStation(1), roll, cx(GAME_DATA, RO_RNG)).state;
    expect(encounterHighlighted(ro.persistent.traces, e)).toBe(true);
    const done = ok(ok(at(mo, 'bai-da-chi-phuong'), clue(CLUE_1), c(0)).state, clue(CLUE_2), c(0)).state;
    expect(encounterHighlighted(done.persistent.traces, e)).toBe(true);
  });
  it('Đài Quan Sát chỉ hiện tên; điểm gặp hiện E · Tiếp cận', () => {
    const d = bai.interactables.find((i) => i.id === 'dai-quan-sat')!;
    expect(findInteractable(bai, { x: d.x, z: d.z })?.hint).toBe('Đài Quan Sát');
    const e = bai.interactables.find((i) => i.id === 'gap-cu-la-ban')!;
    expect(findInteractable(bai, { x: e.x, z: e.z })?.hint).toBe('E · Tiếp cận');
  });
});
