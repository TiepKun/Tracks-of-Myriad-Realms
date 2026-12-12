import { afterEach, describe, expect, it } from 'vitest';
import { SeededRng } from '../../src/core/rng';
import { REGIONS } from '../../src/core/data/regions';
import { applyCommand } from '../../src/core/state/apply';
import { createInitialState } from '../../src/core/state/initial';
import type { GameCommand, GameState } from '../../src/core/state/types';
import { PROTO_IDS } from '../helpers/proto-ids';

// T-033: sửa lỗi từ duyệt T-022 (ChooseHero một lần ghi, kiểm lúc chạy, InspectClue requiresFlags, EnterRegion).
const ctx = { rng: new SeededRng(1) };
const hasViet = (s: string) => /[À-ỹ]/.test(s) || /\s/.test(s);

function ok(state: GameState, cmd: GameCommand): Extract<ReturnType<typeof applyCommand>, { ok: true }> {
  const r = applyCommand(state, cmd, ctx);
  if (!r.ok) throw new Error(r.reason);
  return r;
}
function failReason(state: GameState, cmd: GameCommand): string {
  const r = applyCommand(state, cmd, ctx);
  expect(r.ok).toBe(false);
  if (r.ok) return '';
  expect(hasViet(r.reason)).toBe(true);
  return r.reason;
}
const withHero = (regionId = 'tram-giao-gioi'): GameState => {
  const s = createInitialState();
  return { ...s, persistent: { ...s.persistent, hero: { body: 'nam', calling: 'do-dau' }, regionId, checkpointId: regionId } };
};

describe('T-033 ChooseHero: một lần ghi đặt cả vùng và vị trí khởi đầu', () => {
  it('kết quả có vùng, checkpoint, vị trí và sự kiện region-entered', () => {
    const r = ok(createInitialState(), { kind: 'ChooseHero', body: 'nu', calling: 'cham-thu' });
    const spawn = REGIONS['tram-giao-gioi']!.spawns['bat-dau']!;
    expect(r.persist).toBe(true);
    expect(r.state.persistent.regionId).toBe('tram-giao-gioi');
    expect(r.state.persistent.checkpointId).toBe('tram-giao-gioi');
    expect(r.state.session.hero).toEqual({ x: spawn.x, z: spawn.z });
    expect(r.events).toEqual([
      { kind: 'hero-chosen', hero: { body: 'nu', calling: 'cham-thu', outfit: 'nguoi-lang-thang' } },
      { kind: 'region-entered', regionId: 'tram-giao-gioi', spawnId: 'bat-dau' },
    ]);
  });
  it('vùng khởi đầu luôn đúng dù state tiền hero đang trỏ vùng khác', () => {
    const s = createInitialState();
    const odd = { ...s, persistent: { ...s.persistent, regionId: 'loi-re', checkpointId: 'loi-re' } };
    const r = ok(odd, { kind: 'ChooseHero', body: 'nam', calling: 'do-dau' });
    expect(r.state.persistent.regionId).toBe('tram-giao-gioi');
  });
});

describe('T-033 ChooseHero: kiểm giá trị lúc chạy', () => {
  const bad: unknown[] = ['', 'robot', 'NAM', 1, null, undefined, {}, ...PROTO_IDS];
  for (const v of bad) {
    it(`body ${JSON.stringify(v)} bị từ chối`, () => {
      failReason(createInitialState(), { kind: 'ChooseHero', body: v, calling: 'do-dau' } as unknown as GameCommand);
    });
    it(`calling ${JSON.stringify(v)} bị từ chối`, () => {
      failReason(createInitialState(), { kind: 'ChooseHero', body: 'nam', calling: v } as unknown as GameCommand);
    });
  }
  it('đã có hero thì vẫn từ chối', () => {
    failReason(withHero(), { kind: 'ChooseHero', body: 'nu', calling: 'cham-thu' });
  });
});

describe('T-033 EnterRegion tự kiểm điều kiện', () => {
  it('chưa có hero bị từ chối', () => {
    failReason(createInitialState(), { kind: 'EnterRegion', regionId: 'tram-giao-gioi', spawnId: 'bat-dau' });
  });
  it('không dịch chuyển sang vùng khác vùng hiện tại/checkpoint', () => {
    failReason(withHero('tram-giao-gioi'), { kind: 'EnterRegion', regionId: 'loi-re', spawnId: 'tu-tram' });
  });
  it('vào lại đúng vùng hiện tại thì được', () => {
    const r = ok(withHero('loi-re'), { kind: 'EnterRegion', regionId: 'loi-re', spawnId: 'tu-tram' });
    expect(r.state.persistent.regionId).toBe('loi-re');
    expect(r.state.session.hero).toEqual({ x: 20, z: 52 });
  });
});

describe('T-033 InspectClue kiểm clue.requiresFlags', () => {
  const clue = REGIONS['loi-re']!.interactables.find((i) => i.id === 'rain-trail-01')!;
  afterEach(() => {
    delete clue.requiresFlags;
  });
  it('thiếu cờ thì từ chối, không cấp thưởng', () => {
    clue.requiresFlags = ['mo-khoa-gia-lap'];
    const reason = failReason(withHero('loi-re'), { kind: 'InspectClue', clueId: 'rain-trail-01' });
    expect(reason).toMatch(/chưa mở/);
  });
  it('đủ cờ thì được', () => {
    clue.requiresFlags = ['mo-khoa-gia-lap'];
    const s = withHero('loi-re');
    const withFlag = { ...s, persistent: { ...s.persistent, flags: ['mo-khoa-gia-lap'] } };
    const r = ok(withFlag, { kind: 'InspectClue', clueId: 'rain-trail-01' });
    expect(r.state.persistent.inventory['hat-mua']).toBe(1);
  });
});
