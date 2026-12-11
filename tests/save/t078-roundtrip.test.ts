import { describe, expect, it } from 'vitest';
import { speciesHpTable } from '../../src/core/data/species';
import { migrate } from '../../src/core/save/migrate';
import { fromSave, serialize, toSave } from '../../src/core/save/serialize';
import { validateSave } from '../../src/core/save/validate';
import type { GameCommand, GameState, TraceState } from '../../src/core/state/types';
import { ok, playOut } from '../helpers/t039';
import { CLUE_1, CLUE_2, EASY, MO_RNG, RO_RNG, atStation, cx } from '../helpers/t078';

const ctx = { species: speciesHpTable() };
const AT = '2026-12-11T00:00:00.000Z';

function rt(state: GameState, label: string) {
  const m = migrate(JSON.parse(serialize(toSave(state, AT))));
  if (!m.ok) throw new Error(m.reason);
  const v = validateSave(m.save, ctx);
  expect(v.repaired, label).toEqual([]);
  expect(fromSave(v.save), label).toEqual(state.persistent);
  expect(validateSave(v.save, ctx).repaired, label).toEqual([]);
}

function walk(quality: number, label: string): GameState {
  let s = atStation(1);
  rt(s, `${label}: đầu`);
  const step = (c: GameCommand, name: string, quality_ = quality) => {
    s = ok(s, c, cx(EASY, quality_)).state;
    rt(s, `${label}: ${name}`);
  };
  step({ kind: 'RollTrace' }, 'quay');
  step({ kind: 'UseGate', gateId: 'cong-loi-re' }, 'vào rừng');
  if (quality === MO_RNG) {
    step({ kind: 'InspectTraceClue', clueId: CLUE_1 }, 'manh mối 1');
    step({ kind: 'UseGate', gateId: 'cong-tram' }, 'về trạm giữa chừng');
    step({ kind: 'UseGate', gateId: 'cong-loi-re' }, 'vào lại');
    step({ kind: 'InspectTraceClue', clueId: CLUE_2 }, 'manh mối 2');
  }
  step({ kind: 'StartEncounter', encounterId: 'gap-cu-la-ban' }, 'bắt đầu trận');
  s = playOut(s, 30, cx(EASY, quality)).state;
  rt(s, `${label}: thắng (chờ thuần hóa)`);
  expect(s.persistent.pendingTaming).not.toBeNull();
  step({ kind: 'ChooseTamingAction', actionId: 'doi-manh-quang' }, 'thuần hóa');
  expect(s.persistent.traces[0]!.status).toBe('xong');
  return s;
}

describe('T-078 round-trip save theo từng bước của hai nhánh', () => {
  it('nhánh mờ: mỗi bước lưu và nạp sạch, repaired rỗng', () => {
    const s = walk(MO_RNG, 'mờ');
    expect(s.persistent.traces[0]).toMatchObject({ quality: 'mo', inspectedIds: [CLUE_1, CLUE_2], status: 'xong' });
  });
  it('nhánh rõ: mỗi bước lưu và nạp sạch, repaired rỗng', () => {
    const s = walk(RO_RNG, 'rõ');
    expect(s.persistent.traces[0]).toMatchObject({ quality: 'ro', clueIds: [], status: 'xong' });
  });
});

describe('T-078 validate dấu vết hỏng: sửa nhẹ, không lặp', () => {
  const base = (over: Partial<TraceState> = {}, extra: { flags?: string[] } = {}) => {
    const s = atStation(0);
    const t: TraceState = {
      id: 'san-cu-la-ban', speciesId: 'cu-la-ban', quality: 'mo', clueIds: [CLUE_1, CLUE_2], inspectedIds: [],
      encounterId: 'gap-cu-la-ban', status: 'dang-theo', ...over,
    };
    const save = toSave({ ...s, persistent: { ...s.persistent, traces: [t], flags: [...s.persistent.flags, ...(extra.flags ?? [])] } }, AT);
    return validateSave(JSON.parse(JSON.stringify(save)), ctx);
  };
  const again = (r: ReturnType<typeof base>) => expect(validateSave(JSON.parse(JSON.stringify(r.save)), ctx).repaired).toEqual([]);

  it('trace nguyên vẹn: repaired rỗng', () => {
    expect(base().repaired).toEqual([]);
  });
  it('điểm gặp lạ hoặc lệch loài: bỏ dấu vết', () => {
    for (const bad of [{ encounterId: 'khong-co' }, { encounterId: 'constructor' }, { speciesId: 'nam-o' }]) {
      const r = base(bad);
      expect(r.save.traces, JSON.stringify(bad)).toEqual([]);
      expect(r.repaired.length).toBeGreaterThan(0);
      again(r);
    }
  });
  it('loài không tồn tại trong bảng loài: bỏ (đã có từ trước)', () => {
    expect(base({ speciesId: 'ma' }).save.traces).toEqual([]);
  });
  it('manh mối đã xem không thuộc clueIds: bỏ phần thừa', () => {
    const r = base({ inspectedIds: [CLUE_1, 'la-hoac'] });
    expect(r.save.traces[0]!.inspectedIds).toEqual([CLUE_1]);
    expect(r.save.traces[0]!.status).toBe('dang-theo');
    expect(r.repaired.length).toBeGreaterThan(0);
    again(r);
  });
  it('status lệch: đã xem đủ mà còn dang-theo → mo-diem-gap', () => {
    const r = base({ inspectedIds: [CLUE_1, CLUE_2], status: 'dang-theo' });
    expect(r.save.traces[0]!.status).toBe('mo-diem-gap');
    again(r);
  });
  it('status lệch: dấu mờ chưa xem đủ mà ghi mo-diem-gap → dang-theo (không mở điểm gặp lậu)', () => {
    const r = base({ inspectedIds: [CLUE_1], status: 'mo-diem-gap' });
    expect(r.save.traces[0]!.status).toBe('dang-theo');
    again(r);
  });
  it('status lệch: dấu rõ ghi dang-theo → mo-diem-gap', () => {
    const r = base({ quality: 'ro', clueIds: [], status: 'dang-theo' });
    expect(r.save.traces[0]!.status).toBe('mo-diem-gap');
    again(r);
  });
  it('ghi xong nhưng chưa thuần hóa → hạ về trạng thái suy ra, vẫn đi tiếp được', () => {
    const r = base({ status: 'xong', inspectedIds: [CLUE_1, CLUE_2] });
    expect(r.save.traces[0]!.status).toBe('mo-diem-gap');
    again(r);
  });
  it('đã thuần hóa (cờ tamed) mà trace chưa xong → xong', () => {
    const r = base({ status: 'mo-diem-gap', quality: 'ro', clueIds: [] }, { flags: ['tamed:gap-cu-la-ban'] });
    expect(r.save.traces[0]!.status).toBe('xong');
    again(r);
  });
  it('xong và đã thuần hóa: giữ nguyên', () => {
    const r = base({ status: 'xong', inspectedIds: [CLUE_1, CLUE_2] }, { flags: ['tamed:gap-cu-la-ban'] });
    expect(r.repaired).toEqual([]);
    expect(r.save.traces[0]!.status).toBe('xong');
  });
  it('dùng bảng điểm gặp tiêm vào qua ctx.encounters', () => {
    const s = atStation(0);
    const t: TraceState = {
      id: 'x', speciesId: 'cu-la-ban', quality: 'ro', clueIds: [], inspectedIds: [], encounterId: 'gap-ao', status: 'mo-diem-gap',
    };
    const save = JSON.parse(JSON.stringify(toSave({ ...s, persistent: { ...s.persistent, traces: [t] } }, AT)));
    expect(validateSave(save, ctx).save.traces).toEqual([]);
    const enc = { 'gap-ao': { id: 'gap-ao', speciesId: 'cu-la-ban', regionId: 'loi-re', anchorId: 'a', enemyHp: 1, intentLoop: ['x'], tameable: true, requiresFlags: [] } };
    const hunts = { x: { id: 'x', speciesId: 'cu-la-ban', encounterId: 'gap-ao', clues: [] } };
    expect(validateSave(save, { ...ctx, encounters: enc, hunts }).repaired).toEqual([]);
  });
});
