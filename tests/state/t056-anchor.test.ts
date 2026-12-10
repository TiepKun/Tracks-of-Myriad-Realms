import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../../src/core/data/encounters';
import { GAME_DATA, type GameData } from '../../src/core/data/game-data';
import { REGIONS } from '../../src/core/data/regions';
import { validateData } from '../../src/core/data/validate-data';
import { applyCommand } from '../../src/core/state/apply';
import { TEST_DATA } from '../fixtures/encounters';
import { ctx, loan, ok, reason, stateWith } from '../helpers/t039';

// T-056: StartEncounter phải có vật neo (kind 'encounter') khớp anchorId trong vùng hiện tại.

const startCmd = (encounterId: string) => ({ kind: 'StartEncounter', encounterId }) as const;

describe('T-056 StartEncounter kiểm vật neo của vùng', () => {
  const s = stateWith([loan()], { flags: ['nhan-bo-den'] });

  it('điểm gặp có vật neo ở Lối Rễ (gap-nam-o) vẫn bắt đầu được', () => {
    expect(ok(s, startCmd('gap-nam-o')).state.session.battle?.encounterId).toBe('gap-nam-o');
  });

  it.each(['gap-cu-la-ban', 'gap-oc'])('%s: vùng không có vật neo tương ứng → từ chối bằng tiếng Việt', (id) => {
    expect(ENCOUNTERS[id]!.regionId).toBe('loi-re');
    expect(REGIONS['loi-re']!.interactables.some((i) => i.id === ENCOUNTERS[id]!.anchorId)).toBe(false);
    const why = reason(s, startCmd(id));
    expect(why).toMatch(/điểm gặp/i);
  });

  it('từ chối không đổi state', () => {
    const r = applyCommand(s, startCmd('gap-oc'), ctx);
    expect(r.ok).toBe(false);
    expect(s.session.battle).toBeNull();
  });

  it('vật neo trùng id nhưng không phải kind encounter → từ chối', () => {
    const data: GameData = {
      ...GAME_DATA,
      encounters: { ...GAME_DATA.encounters, 'gap-nam-o': { ...GAME_DATA.encounters['gap-nam-o']!, anchorId: 'cong-tram' } },
    };
    const r = applyCommand(s, startCmd('gap-nam-o'), { ...ctx, data });
    expect(r.ok).toBe(false);
  });

  it('vật neo không tồn tại trong vùng (dữ liệu tiêm) → từ chối', () => {
    const data: GameData = {
      ...GAME_DATA,
      encounters: { ...GAME_DATA.encounters, 'gap-nam-o': { ...GAME_DATA.encounters['gap-nam-o']!, anchorId: 'khong-co-vat-neo' } },
    };
    const r = applyCommand(s, startCmd('gap-nam-o'), { ...ctx, data });
    expect(r.ok).toBe(false);
  });

  it('requiresFlags của điểm gặp vẫn được kiểm khi vật neo có mặt', () => {
    const data: GameData = {
      ...GAME_DATA,
      encounters: { ...GAME_DATA.encounters, 'gap-nam-o': { ...GAME_DATA.encounters['gap-nam-o']!, requiresFlags: ['mo-khoa'] } },
    };
    expect(applyCommand(s, startCmd('gap-nam-o'), { ...ctx, data }).ok).toBe(false);
    const flagged = { ...s, persistent: { ...s.persistent, flags: ['nhan-bo-den', 'mo-khoa'] } };
    expect(applyCommand(flagged, startCmd('gap-nam-o'), { ...ctx, data }).ok).toBe(true);
  });
});

describe('T-056 cu-la-ban-thu chỉ là dữ liệu test', () => {
  it('không có trong ENCOUNTERS và GAME_DATA dùng thật', () => {
    expect(ENCOUNTERS['cu-la-ban-thu']).toBeUndefined();
    expect(GAME_DATA.encounters['cu-la-ban-thu']).toBeUndefined();
  });
  it('dữ liệu thật vẫn hợp lệ; bản test có thêm điểm gặp không thuần hóa', () => {
    expect(validateData()).toEqual([]);
    expect(TEST_DATA.encounters['cu-la-ban-thu']).toMatchObject({ enemyHp: 36, tameable: false });
  });
});
