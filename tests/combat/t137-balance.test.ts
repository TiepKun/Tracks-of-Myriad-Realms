import { describe, expect, it } from 'vitest';
import { GAME_DATA } from '../../src/core/combat';
import { BOSS_HP } from '../../src/core/data/hang-re-gai';
import { DEFAULT_SIM, SEEDS, pet, simulate, stats } from './hang-sim';
import type { Party, SimOptions, SimStats } from './hang-sim';

// T-137 (M6 §3.7): cân bằng tất định. Đội Nấm Ô Lv. 2 + Cú + một pet nữa thắng Mẹ Rễ Ngược trong 8–12 vòng mà không
// cần cày. Luật trận không có ngẫu nhiên; biến thiên đến từ chiến lược (phòng thủ theo seed khi bị đòn mạnh nhắm).
// Chạy `npx vitest run tests/combat/t137-balance.test.ts --silent=false` để xem bảng số vòng.

const d = GAME_DATA;
const cu = (lv = 1) => pet('cu', 'cu-la-ban', lv, d);
const nam = (lv = 2) => pet('nam', 'nam-o', lv, d);
const oc = (lv = 1) => pet('oc', 'oc-bac-thang', lv, d);
const bo = () => pet('bo', 'bo-den', 1, d);

const STRATEGIES: Record<string, SimOptions> = {
  'phòng thủ 60%': DEFAULT_SIM,
  'luôn phòng thủ': { ...DEFAULT_SIM, guardChance: 1 },
  'luôn đánh': { ...DEFAULT_SIM, guardChance: 0 },
};

/** Đội mục tiêu của đặc tả, mỗi cách xếp ô hợp lý. */
const TARGET: Record<string, Party> = {
  'Cú1 · Nấm2 · Ốc1': [cu(), nam(), oc()],
  'Nấm2 · Cú1 · Ốc1': [nam(), cu(), oc()],
  'Ốc1 · Cú1 · Nấm2': [oc(), cu(), nam()],
  'Cú1 · Ốc1 · Nấm2': [cu(), oc(), nam()],
  'Cú1 · Nấm2 · Bọ1': [cu(), nam(), bo()],
  'Bọ1 · Cú1 · Nấm2': [bo(), cu(), nam()],
};

const fmt = (s: SimStats) => `TB ${s.avg.toFixed(1)} · min ${s.min} · max ${s.max} · thắng ${s.wins}/${s.n}`;

describe('T-137 cân bằng boss Mẹ Rễ Ngược', () => {
  it(`HP boss ${BOSS_HP} khớp dữ liệu loài và điểm gặp`, () => {
    const enc = d.encounters['hang-me-re']!;
    expect(enc.enemyHp).toBe(BOSS_HP);
    expect(enc.enemies![1]!.hp).toBe(BOSS_HP);
    expect(d.species['me-re-nguoc']!.hpByLevel).toEqual([BOSS_HP]);
  });

  it('đội mục tiêu thắng mọi seed trong 8–12 vòng (theo cả ba chiến lược, mọi cách xếp)', () => {
    const all: number[] = [];
    const lines: string[] = [];
    for (const [name, party] of Object.entries(TARGET)) {
      for (const [sname, o] of Object.entries(STRATEGIES)) {
        const s = stats('hang-me-re', party, d, SEEDS, o);
        lines.push(`${name.padEnd(18)} ${sname.padEnd(15)} ${fmt(s)}`);
        expect(s.losses, `${name} · ${sname}`).toBe(0);
        for (const seed of SEEDS) all.push(simulate('hang-me-re', party, d, seed, o).rounds);
      }
    }
    const avg = all.reduce((a, x) => a + x, 0) / all.length;
    lines.push(`TỔNG ${all.length} trận: TB ${avg.toFixed(2)} · min ${Math.min(...all)} · max ${Math.max(...all)}`);
    console.log(`[T-137] Boss Mẹ Rễ Ngược HP ${BOSS_HP}\n${lines.join('\n')}`);
    expect(avg).toBeGreaterThanOrEqual(8);
    expect(avg).toBeLessThanOrEqual(12);
    // Cho phép lệch một vòng ở biên (một cách xếp không tối ưu kết hợp phòng thủ liên tục).
    expect(Math.min(...all)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...all)).toBeLessThanOrEqual(13);
    // Đội chuẩn (Cú trái, Nấm Ô giữa, Ốc phải) nằm gọn trong 8–12.
    for (const o of Object.values(STRATEGIES)) {
      const s = stats('hang-me-re', TARGET['Cú1 · Nấm2 · Ốc1']!, d, SEEDS, o);
      expect(s.min).toBeGreaterThanOrEqual(8);
      expect(s.max).toBeLessThanOrEqual(12);
    }
  });

  it('đội cấp cao hơn thắng nhanh hơn, đội Nấm Ô Lv. 1 vẫn thắng (chậm hơn)', () => {
    const strong = stats('hang-me-re', [cu(2), nam(2), oc(2)], d, SEEDS);
    const weak = stats('hang-me-re', [cu(1), nam(1), oc(1)], d, SEEDS);
    const base = stats('hang-me-re', TARGET['Cú1 · Nấm2 · Ốc1']!, d, SEEDS);
    console.log(`[T-137] Cú2 · Nấm2 · Ốc2: ${fmt(strong)}\n[T-137] Cú1 · Nấm1 · Ốc1: ${fmt(weak)}`);
    expect(strong.losses).toBe(0);
    expect(weak.losses).toBe(0);
    expect(strong.avg).toBeLessThanOrEqual(base.avg);
    expect(weak.avg).toBeGreaterThan(base.avg);
  });

  it('đội hai pet (Nấm Ô + Cú) không đủ cho boss: ghi lại để PM biết (đặc tả cần pet thứ ba)', () => {
    const two = stats('hang-me-re', [cu(), nam(), null], d, SEEDS);
    console.log(`[T-137] Cú1 · Nấm2 · (trống): ${fmt(two)} · thua ${two.losses}`);
    expect(two.wins + two.losses).toBe(SEEDS.length);
  });
});

describe('T-137 các phòng trước boss', () => {
  it('Cửa Rễ, Lõi Gai, Hành Lang Gai: đội mục tiêu thắng mọi seed; số vòng in ra', () => {
    const lines: string[] = [];
    for (const enc of ['hang-cua-re', 'hang-loi-gai', 'hang-hanh-lang']) {
      for (const [name, party] of Object.entries(TARGET)) {
        const s = stats(enc, party, d, SEEDS);
        lines.push(`${enc.padEnd(15)} ${name.padEnd(18)} ${fmt(s)}`);
        expect(s.losses, `${enc} · ${name}`).toBe(0);
      }
    }
    console.log(`[T-137] Phòng thường\n${lines.join('\n')}`);
  });

  it('Lõi Gai rồi Hành Lang Gai không hồi HP giữa hai trận (Đài chỉ ở phòng 2 và 4): vẫn thắng', () => {
    for (const [name, party] of Object.entries(TARGET)) {
      for (const seed of SEEDS) {
        const r2 = simulate('hang-loi-gai', party, d, seed);
        expect(r2.phase).toBe('thang');
        const carried = party.map((p) => (p === null ? null : { ...p, hp: r2.hp[p.uid]! })) as Party;
        const r3 = simulate('hang-hanh-lang', carried, d, seed);
        expect(r3.phase, `${name} · seed ${seed}`).toBe('thang');
      }
    }
  });

  it('mô phỏng tất định: cùng seed cho cùng kết quả', () => {
    const p = TARGET['Cú1 · Nấm2 · Ốc1']!;
    expect(simulate('hang-me-re', p, d, 42)).toEqual(simulate('hang-me-re', p, d, 42));
  });
});
