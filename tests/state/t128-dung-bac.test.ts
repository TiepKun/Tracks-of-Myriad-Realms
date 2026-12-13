import { describe, expect, it } from 'vitest';
import { KNOWN_FLAGS } from '../../src/core/data/flags';
import { REGIONS } from '../../src/core/data/regions';
import { speciesHpTable } from '../../src/core/data/species';
import { migrate } from '../../src/core/save/migrate';
import { fromSave, serialize, toSave } from '../../src/core/save/serialize';
import { validateSave } from '../../src/core/save/validate';
import type { GameState, PetInstance } from '../../src/core/state/types';
import { stepHero } from '../../src/core/world/move';
import { groundHeight } from '../../src/core/world/ground';
import { validateRegions } from '../../src/core/world/validate';
import { obstacleFlag } from '../../src/core/state/field';
import { commandFor, findInteractable } from '../../src/game/interact';
import { loan, ok, reason, run, stateWith } from '../helpers/t039';

const FLAG = 'bac:bai-da-go';
const FLAGS = ['nhan-bo-den', 'd03-ve-tram', 'tamed:oc-1'];
const oc = (over: Partial<PetInstance> = {}): PetInstance => ({ uid: 'pet:oc-1', speciesId: 'oc-bac-thang', level: 1, hp: 38, bond: 0, isLoan: false, ...over });
const ready = (over: Partial<GameState['persistent']> = {}): GameState =>
  stateWith([oc()], { regionId: 'bai-da-chi-phuong', flags: FLAGS, followerUid: 'pet:oc-1', followerVisible: true, ...over });
const cmd = { kind: 'UseFieldAbility', obstacleId: 'go-da' } as const;
const region = REGIONS['bai-da-chi-phuong']!;

describe('T-128 Dựng Bậc ở Gờ Đá', () => {
  it('dữ liệu: cờ mới có trong danh sách, vùng hợp lệ', () => {
    expect(KNOWN_FLAGS).toContain(FLAG);
    expect(validateRegions(REGIONS)).toEqual([]);
  });
  it('thành công: đặt cờ bac:bai-da-go, sự kiện, persist', () => {
    const r = ok(ready(), cmd);
    expect(r.persist).toBe(true);
    expect(r.state.persistent.flags).toContain(FLAG);
    expect(r.events).toEqual([{ kind: 'field-ability-used', obstacleId: 'go-da', abilityId: 'dung-bac', flag: FLAG }]);
  });
  it('lặp lại: ok, không persist, không thêm cờ hay sự kiện', () => {
    const s = ok(ready(), cmd).state;
    const r2 = ok(s, cmd);
    expect(r2.persist).toBe(false);
    expect(r2.events).toEqual([]);
    expect(r2.state.persistent.flags.filter((f) => f === FLAG)).toHaveLength(1);
  });
  it('từ chối: không Ốc đi theo, Ốc ẩn, pet khác, chưa D03, vùng khác, vật khác', () => {
    expect(reason(ready({ followerUid: null, followerVisible: false }), cmd)).toBe('Cần Ốc Bậc Thang đi theo để dựng bậc.');
    expect(reason(ready({ followerVisible: false }), cmd)).toBe('Cần Ốc Bậc Thang đi theo để dựng bậc.');
    const bo = stateWith([oc(), loan()], { regionId: 'bai-da-chi-phuong', flags: FLAGS, followerUid: 'loan:bo-den-1', followerVisible: true });
    expect(reason(bo, cmd)).toBe('Cần Ốc Bậc Thang đi theo để dựng bậc.');
    expect(reason(ready({ flags: ['nhan-bo-den'] }), cmd)).toContain('Diệp');
    expect(reason(ready({ regionId: 'loi-re' }), cmd)).toContain('chướng ngại');
    expect(reason(ready(), { kind: 'UseFieldAbility', obstacleId: 'hat-tren-go' })).toContain('chướng ngại');
  });
  it('tất định và không đột biến đầu vào', () => {
    expect(run(ready(), cmd)).toEqual(run(ready(), cmd));
  });
  it('bản lưu có cờ mới không lỗi, không sửa, khứ hồi giữ cờ', () => {
    const s = ok(ready(), cmd).state;
    const m = migrate(JSON.parse(serialize(toSave(s, '2026-12-13T00:00:00.000Z'))));
    if (!m.ok) throw new Error(m.reason);
    const v = validateSave(m.save, { species: speciesHpTable() });
    expect(v.repaired).toEqual([]);
    expect(fromSave(v.save).flags).toContain(FLAG);
  });
  it('Hạt Mưa trên gờ: nhặt một lần, cờ chưa có thì chưa mở', () => {
    const inspect = { kind: 'InspectClue', clueId: 'hat-tren-go' } as const;
    expect(reason(ready(), inspect)).toContain('chưa mở');
    const withStairs = ok(ready(), cmd).state;
    const a = ok(withStairs, inspect);
    expect(a.state.persistent.inventory['hat-mua']).toBe(1);
    expect(a.state.persistent.claimedRewardIds).toContain('go-da-hat-mua');
    const b = ok(a.state, inspect);
    expect(b.persist).toBe(false);
    expect(b.state.persistent.inventory['hat-mua']).toBe(1);
  });
});

describe('T-128 gờ đá: va chạm, độ cao, gợi ý', () => {
  const walkTo = (from: { x: number; z: number }, to: { x: number; z: number }, flags: string[]): { x: number; z: number } => {
    let p = from;
    for (let i = 0; i < 400; i++) {
      const dx = to.x - p.x;
      const dz = to.z - p.z;
      const l = Math.hypot(dx, dz);
      if (l < 0.05) break;
      p = stepHero(p, { x: dx / l, z: dz / l }, 5, 16, region, undefined, flags);
    }
    return p;
  };
  it('chưa có bậc: không vào được gờ từ mọi phía, độ cao 0', () => {
    for (const from of [{ x: 24, z: 36 }, { x: 18, z: 31 }, { x: 24, z: 26 }, { x: 30, z: 31 }]) {
      const p = walkTo(from, { x: 24, z: 31 }, []);
      expect(groundHeight(region, p.x, p.z, [])).toBe(0);
      expect(Math.abs(p.x - 24) > 3 || Math.abs(p.z - 31) > 2).toBe(true);
    }
  });
  it('có bậc: lên được gờ qua bậc phía nam, đứng ở độ cao 0,9; các phía khác vẫn chặn', () => {
    const f = [FLAG];
    const up = walkTo({ x: 24, z: 37 }, { x: 24, z: 31 }, f);
    expect(Math.hypot(up.x - 24, up.z - 31)).toBeLessThan(0.3);
    expect(groundHeight(region, up.x, up.z, f)).toBeCloseTo(0.9);
    expect(groundHeight(region, 24, 34.05, f)).toBeCloseTo(0.3);
    expect(groundHeight(region, 24, 33.35, f)).toBeCloseTo(0.6);
    const side = walkTo({ x: 18, z: 31 }, { x: 24, z: 31 }, f);
    expect(groundHeight(region, side.x, side.z, f)).toBe(0);
    expect(groundHeight(region, 24, 31, [])).toBe(0);
  });
  it('gợi ý: chưa có Ốc thì chỉ nhắc, có Ốc đi theo mời Dựng Bậc, có bậc thì hiện phần thưởng trên gờ', () => {
    const go = region.interactables.find((i) => i.id === 'go-da')!;
    const base = { flags: FLAGS, pets: [] as PetInstance[], followerUid: null, followerVisible: false };
    expect(findInteractable(region, { x: go.x, z: go.z }, [], undefined, base)?.hint).toBe('Gờ đá cao. Ốc Bậc Thang có thể dựng bậc.');
    expect(commandFor(go, base)).toBeNull();
    const withOc = { ...base, pets: [oc()], followerUid: 'pet:oc-1', followerVisible: true };
    expect(findInteractable(region, { x: go.x, z: go.z }, [], undefined, withOc)?.hint).toBe('E · Dựng Bậc');
    expect(commandFor(go, withOc, { region })).toEqual(cmd);
    const done = { ...withOc, flags: [...FLAGS, FLAG] };
    expect(commandFor(go, done, { region })).toBeNull();
    expect(findInteractable(region, { x: 24, z: 30.8 }, [], undefined, withOc)?.interactable.id).not.toBe('hat-tren-go'); // chưa có bậc: không gợi ý vật trên gờ
    expect(findInteractable(region, { x: 24, z: 30.8 }, [], undefined, done)?.hint).toBe('E · Nhặt Hạt Mưa');
  });
  it('N1: đứng dưới đất cạnh gờ (4 phía) thì không có gợi ý Hạt Mưa và lệnh bị từ chối', () => {
    const base = { flags: [...FLAGS, FLAG], pets: [] as PetInstance[], followerUid: null, followerVisible: false };
    const hat = region.interactables.find((i) => i.id === 'hat-tren-go')!;
    // Gờ tâm (24; 31), 6 x 4: quanh gờ, cách mép khoảng 0,3 m.
    for (const p of [{ x: 24, z: 28.7 }, { x: 20.7, z: 31 }, { x: 27.3, z: 31 }, { x: 24, z: 33.3 }]) {
      expect(groundHeight(region, p.x, p.z, base.flags)).toBeLessThan(0.9);
      expect(findInteractable(region, p, [], undefined, base)?.interactable.id).not.toBe('hat-tren-go');
      expect(commandFor(hat, base, { region, pos: p })).toBeNull();
    }
    expect(commandFor(hat, base, { region, pos: { x: 24, z: 30.8 } })).toEqual({ kind: 'InspectClue', clueId: 'hat-tren-go' });
  });
  it('G2: cờ Dựng Bậc suy từ Ledge.flag của gờ chướng ngại mở', () => {
    const go = region.interactables.find((i) => i.id === 'go-da')!;
    expect(obstacleFlag(region, go)).toBe(region.ledges![0]!.flag);
    const alt = { ...region, ledges: [{ ...region.ledges![0]!, flag: 'bac:khac' }] };
    expect(obstacleFlag(alt, go)).toBe('bac:khac'); // đổi cờ ở gờ thì cờ đặt đổi theo
  });
});
