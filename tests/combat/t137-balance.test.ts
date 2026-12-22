import { describe, expect, it } from 'vitest';
import { GAME_DATA } from '../../src/core/combat';
import { BOSS_HP } from '../../src/core/data/hang-re-gai';
import { REWARDS } from '../../src/core/data/rewards';
import { FEED_COST, MAX_PET_LEVEL } from '../../src/core/state/care';
import { DEFAULT_SIM, SEEDS, beamSearch, pet, simulate, stats } from './hang-sim';
import type { Party, SimOptions, SimStats } from './hang-sim';

// T-137, T-154 (M6 §3.7): cân bằng tất định. Đội người chơi thật khi tới hang (Nấm Ô Lv. 2 + Cú La Bàn Lv. 1 + Ốc Bậc
// Thang Lv. 1, Ốc thuần hóa ở hốc rễ Lối Rễ từ T-154) thắng Mẹ Rễ Ngược trong 8–12 vòng, cho phép 13 khi phòng thủ liên
// tục, mà không cần cày. Luật trận không có ngẫu nhiên; biến thiên chỉ đến từ chiến lược (xem hang-sim.ts):
//   - "luôn đánh", "luôn phòng thủ" và hai bản "đổi chỗ" đi kèm: KHÔNG dùng rng, mọi seed cho cùng một trận;
//   - "phòng thủ 60%" và "đổi chỗ · 60%": tung rng mỗi lần bị đòn mạnh nhắm, nên khác theo seed.
// Chạy `npx vitest run tests/combat/t137-balance.test.ts --silent=false` để xem bảng số vòng.

const d = GAME_DATA;
const cu = (lv = 1) => pet('cu', 'cu-la-ban', lv, d);
const nam = (lv = 2) => pet('nam', 'nam-o', lv, d);
const oc = (lv = 1) => pet('oc', 'oc-bac-thang', lv, d);

const STRATEGIES: Record<string, SimOptions> = {
  'phòng thủ 60%': DEFAULT_SIM,
  'luôn phòng thủ': { ...DEFAULT_SIM, guardChance: 1 },
  'luôn đánh': { ...DEFAULT_SIM, guardChance: 0 },
  'đổi chỗ · 60%': { ...DEFAULT_SIM, swap: true },
  'đổi chỗ · luôn thủ': { ...DEFAULT_SIM, guardChance: 1, swap: true },
  'đổi chỗ · luôn đánh': { ...DEFAULT_SIM, guardChance: 0, swap: true },
};
/** Chiến lược có tung rng (khác theo seed). Các chiến lược còn lại cho cùng kết quả ở mọi seed. */
const SEEDED = new Set(['phòng thủ 60%', 'đổi chỗ · 60%']);

/** Đội người chơi thật khi tới hang, đủ sáu cách xếp ô. */
const REAL: Record<string, Party> = {
  'Cú1 · Nấm2 · Ốc1': [cu(), nam(), oc()],
  'Cú1 · Ốc1 · Nấm2': [cu(), oc(), nam()],
  'Nấm2 · Cú1 · Ốc1': [nam(), cu(), oc()],
  'Nấm2 · Ốc1 · Cú1': [nam(), oc(), cu()],
  'Ốc1 · Cú1 · Nấm2': [oc(), cu(), nam()],
  'Ốc1 · Nấm2 · Cú1': [oc(), nam(), cu()],
};
/** Đội hai pet (chưa thuần hóa Ốc): Nấm Ô Lv. 2 + Cú Lv. 1, đủ sáu cách xếp (ô trống ở trái, giữa hoặc phải). */
const TWO: Record<string, Party> = {
  'Cú1 · Nấm2 · —': [cu(), nam(), null],
  'Nấm2 · Cú1 · —': [nam(), cu(), null],
  '— · Nấm2 · Cú1': [null, nam(), cu()],
  '— · Cú1 · Nấm2': [null, cu(), nam()],
  'Cú1 · — · Nấm2': [cu(), null, nam()],
  'Nấm2 · — · Cú1': [nam(), null, cu()],
};

const fmt = (s: SimStats) =>
  `TB ${s.avg.toFixed(1)} · min ${s.min} · max ${s.max} · thắng ${s.wins}/${s.n}${s.distinct > 1 ? ` · ${s.distinct} kết quả theo seed` : ''}${s.swaps > 0 ? ` · đổi chỗ ${s.swaps}` : ''}`;
/** Tóm tắt kết quả một ô của bảng đội hai pet. */
const brief = (s: SimStats): string => (s.wins === 0 ? 'thua' : `thắng ${s.wins}/${s.n} · ${s.min}–${s.max} vòng`);

describe('T-137/T-154 cân bằng boss Mẹ Rễ Ngược', () => {
  it(`HP boss ${BOSS_HP} khớp dữ liệu loài và điểm gặp`, () => {
    const enc = d.encounters['hang-me-re']!;
    expect(enc.enemyHp).toBe(BOSS_HP);
    expect(enc.enemies![1]!.hp).toBe(BOSS_HP);
    expect(d.species['me-re-nguoc']!.hpByLevel).toEqual([BOSS_HP]);
  });

  it('cấp của đội thật: demo chỉ có một Khẩu phần nên chỉ một pet lên Lv. 2 (Nấm Ô, Diệp đòi trước khi mượn đội); Cú và Ốc thuần hóa ở Lv. 1', () => {
    const rations = Object.values(REWARDS).filter((r) => r.itemId === 'khau-phan').reduce((a, r) => a + r.amount, 0);
    expect(rations).toBe(FEED_COST); // nâng cấp cần Thân thiết 1 = một lần cho ăn
    expect(MAX_PET_LEVEL).toBe(2);
    expect([cu().level, nam().level, oc().level]).toEqual([1, 2, 1]);
  });

  it('đội thật thắng mọi seed trong 8–13 vòng (mọi cách xếp, mọi chiến lược); 13 chỉ khi phòng thủ nhiều; đổi chỗ gọn trong 8–12', () => {
    const all: number[] = [];
    const lines: string[] = [];
    for (const [name, party] of Object.entries(REAL)) {
      for (const [sname, o] of Object.entries(STRATEGIES)) {
        const s = stats('hang-me-re', party, d, SEEDS, o);
        lines.push(`${name.padEnd(18)} ${sname.padEnd(19)} ${fmt(s)}`);
        expect(s.losses, `${name} · ${sname}`).toBe(0);
        expect(s.min, `${name} · ${sname}`).toBeGreaterThanOrEqual(8);
        expect(s.max, `${name} · ${sname}`).toBeLessThanOrEqual(13);
        // 13 vòng chỉ khi phòng thủ nhiều (luôn phòng thủ, hoặc seed tung ra nhiều lần phòng thủ) mà không đổi chỗ.
        if (s.max === 13) expect(['luôn phòng thủ', 'phòng thủ 60%'], `${name} · ${sname}: 13 vòng`).toContain(sname);
        if (o.swap) {
          expect(s.max, `${name} · ${sname}`).toBeLessThanOrEqual(12);
          expect(s.swaps, `${name} · ${sname}: chiến lược đổi chỗ phải đổi chỗ thật`).toBeGreaterThan(0);
        }
        // Chiến lược không tung rng cho cùng kết quả ở mọi seed.
        if (!SEEDED.has(sname)) expect(s.distinct, `${name} · ${sname}`).toBe(1);
        for (const seed of SEEDS) all.push(simulate('hang-me-re', party, d, seed, o).rounds);
      }
    }
    const avg = all.reduce((a, x) => a + x, 0) / all.length;
    lines.push(`TỔNG ${all.length} trận (${Object.keys(REAL).length} cách xếp × ${Object.keys(STRATEGIES).length} chiến lược × ${SEEDS.length} seed): TB ${avg.toFixed(2)} · min ${Math.min(...all)} · max ${Math.max(...all)}`);
    console.log(`[T-154] Boss Mẹ Rễ Ngược HP ${BOSS_HP}, đội thật Nấm Ô Lv. 2 + Cú Lv. 1 + Ốc Lv. 1\n${lines.join('\n')}`);
    expect(avg).toBeGreaterThanOrEqual(8);
    expect(avg).toBeLessThanOrEqual(12);
    // Đội chuẩn (Cú trái, Nấm Ô giữa, Ốc phải) nằm gọn trong 8–12 ở mọi chiến lược.
    for (const o of Object.values(STRATEGIES)) {
      const s = stats('hang-me-re', REAL['Cú1 · Nấm2 · Ốc1']!, d, SEEDS, o);
      expect(s.min).toBeGreaterThanOrEqual(8);
      expect(s.max).toBeLessThanOrEqual(12);
    }
    // Chiến lược có rng thật sự khác theo seed ở trận boss.
    expect(stats('hang-me-re', REAL['Cú1 · Nấm2 · Ốc1']!, d, SEEDS, STRATEGIES['phòng thủ 60%']!).distinct).toBeGreaterThan(1);
  });

  it('cận trên người chơi giỏi (tìm kiếm chùm, có đổi chỗ): đội thật thắng boss trong 8 vòng', () => {
    expect(beamSearch('hang-me-re', REAL['Cú1 · Nấm2 · Ốc1']!, d, 200)).toEqual({ win: true, rounds: 8 });
  });

  it('đội cấp cao hơn thắng nhanh hơn, đội Nấm Ô Lv. 1 vẫn thắng (chậm hơn)', () => {
    const strong = stats('hang-me-re', [cu(2), nam(2), oc(2)], d, SEEDS);
    const weak = stats('hang-me-re', [cu(1), nam(1), oc(1)], d, SEEDS);
    const base = stats('hang-me-re', REAL['Cú1 · Nấm2 · Ốc1']!, d, SEEDS);
    console.log(`[T-154] Cú2 · Nấm2 · Ốc2: ${fmt(strong)}\n[T-154] Cú1 · Nấm1 · Ốc1: ${fmt(weak)}`);
    expect(strong.losses).toBe(0);
    expect(weak.losses).toBe(0);
    expect(strong.avg).toBeLessThanOrEqual(base.avg);
    expect(weak.avg).toBeGreaterThan(base.avg);
  });

  it('đội hai pet (Nấm Ô Lv. 2 + Cú Lv. 1, chưa có Ốc): chiến lược đơn giản thua gần như mọi seed; chơi gần tối ưu thắng ở 12 vòng', () => {
    const table: Record<string, Record<string, string>> = {};
    for (const [name, party] of Object.entries(TWO)) {
      table[name] = {};
      for (const [sname, o] of Object.entries(STRATEGIES)) table[name]![sname] = brief(stats('hang-me-re', party, d, SEEDS, o));
    }
    console.log(`[T-154] Boss, đội hai pet\n${Object.entries(table).map(([n, r]) => `${n.padEnd(16)} ${Object.entries(r).map(([k, v]) => `${k}: ${v}`).join(' | ')}`).join('\n')}`);
    const lose = { 'phòng thủ 60%': 'thua', 'luôn phòng thủ': 'thua', 'luôn đánh': 'thua', 'đổi chỗ · 60%': 'thua', 'đổi chỗ · luôn thủ': 'thua', 'đổi chỗ · luôn đánh': 'thua' };
    expect(table).toEqual({
      'Cú1 · Nấm2 · —': lose,
      'Nấm2 · Cú1 · —': { ...lose, 'đổi chỗ · 60%': 'thắng 11/50 · 15–18 vòng' },
      '— · Nấm2 · Cú1': lose,
      '— · Cú1 · Nấm2': lose,
      'Cú1 · — · Nấm2': { ...lose, 'đổi chỗ · 60%': 'thắng 8/50 · 16–18 vòng' },
      'Nấm2 · — · Cú1': lose,
    });
    // Cận trên (tìm kiếm chùm có đổi chỗ, mọi tổ hợp lệnh): thắng đúng ở mép trên 12 vòng, trừ hai cách xếp trống ô trái
    // (pet ô giữa hứng mọi đòn đơn và Gai Tràn).
    const beam = Object.fromEntries(Object.entries(TWO).map(([n, p]) => [n, beamSearch('hang-me-re', p, d, 200)]));
    console.log(`[T-154] Boss, đội hai pet, tìm kiếm chùm 200: ${JSON.stringify(beam)}`);
    expect(beam).toEqual({
      'Cú1 · Nấm2 · —': { win: true, rounds: 12 },
      'Nấm2 · Cú1 · —': { win: true, rounds: 12 },
      '— · Nấm2 · Cú1': { win: false, rounds: 25 },
      '— · Cú1 · Nấm2': { win: false, rounds: 25 },
      'Cú1 · — · Nấm2': { win: true, rounds: 12 },
      'Nấm2 · — · Cú1': { win: true, rounds: 12 },
    });
  });
});

describe('T-137/T-154 các phòng trước boss', () => {
  it('Cửa Rễ, Lõi Gai, Hành Lang Gai: đội thật thắng mọi seed ở mọi chiến lược; số vòng in ra', () => {
    const lines: string[] = [];
    for (const enc of ['hang-cua-re', 'hang-loi-gai', 'hang-hanh-lang']) {
      for (const [name, party] of Object.entries(REAL)) {
        for (const [sname, o] of Object.entries(STRATEGIES)) {
          const s = stats(enc, party, d, SEEDS, o);
          if (sname === 'phòng thủ 60%' || sname === 'đổi chỗ · 60%') lines.push(`${enc.padEnd(15)} ${name.padEnd(18)} ${sname.padEnd(19)} ${fmt(s)}`);
          expect(s.losses, `${enc} · ${name} · ${sname}`).toBe(0);
        }
      }
    }
    console.log(`[T-154] Phòng thường, đội thật\n${lines.join('\n')}`);
  });

  it('đội hai pet ở Hành Lang Gai: chỉ thắng khi Nấm Ô đứng ô trái (phòng thủ liên tục 10 vòng, hoặc Cú ô phải luôn đánh 11 vòng)', () => {
    const table: Record<string, Record<string, string>> = {};
    for (const [name, party] of Object.entries(TWO)) {
      table[name] = {};
      for (const [sname, o] of Object.entries(STRATEGIES)) table[name]![sname] = brief(stats('hang-hanh-lang', party, d, SEEDS, o));
    }
    console.log(`[T-154] Hành Lang Gai, đội hai pet\n${Object.entries(table).map(([n, r]) => `${n.padEnd(16)} ${Object.entries(r).map(([k, v]) => `${k}: ${v}`).join(' | ')}`).join('\n')}`);
    const lose = { 'phòng thủ 60%': 'thua', 'luôn phòng thủ': 'thua', 'luôn đánh': 'thua', 'đổi chỗ · 60%': 'thua', 'đổi chỗ · luôn thủ': 'thua', 'đổi chỗ · luôn đánh': 'thua' };
    expect(table).toEqual({
      'Cú1 · Nấm2 · —': lose,
      'Nấm2 · Cú1 · —': {
        ...lose, 'phòng thủ 60%': 'thắng 22/50 · 10–10 vòng', 'luôn phòng thủ': 'thắng 50/50 · 10–10 vòng',
        'đổi chỗ · 60%': 'thắng 22/50 · 10–10 vòng', 'đổi chỗ · luôn thủ': 'thắng 50/50 · 10–10 vòng',
      },
      '— · Nấm2 · Cú1': lose,
      '— · Cú1 · Nấm2': lose,
      'Cú1 · — · Nấm2': lose,
      'Nấm2 · — · Cú1': { ...lose, 'phòng thủ 60%': 'thắng 5/50 · 11–12 vòng', 'luôn đánh': 'thắng 50/50 · 11–11 vòng' },
    });
  });

  it('Lõi Gai rồi Hành Lang Gai không hồi HP giữa hai trận (Đài ở phòng 2 trước trận Lõi, phòng 4 sau Hành Lang): đội thật vẫn thắng', () => {
    for (const [name, party] of Object.entries(REAL)) {
      for (const [sname, o] of Object.entries(STRATEGIES)) {
        for (const seed of SEEDS) {
          const r2 = simulate('hang-loi-gai', party, d, seed, o);
          expect(r2.phase).toBe('thang');
          const carried = party.map((p) => (p === null ? null : { ...p, hp: r2.hp[p.uid]! })) as Party;
          const r3 = simulate('hang-hanh-lang', carried, d, seed, o);
          expect(r3.phase, `${name} · ${sname} · seed ${seed}`).toBe('thang');
        }
      }
    }
  });

  it('mô phỏng tất định: cùng seed cho cùng kết quả', () => {
    const p = REAL['Cú1 · Nấm2 · Ốc1']!;
    expect(simulate('hang-me-re', p, d, 42)).toEqual(simulate('hang-me-re', p, d, 42));
    expect(simulate('hang-me-re', p, d, 42, STRATEGIES['đổi chỗ · 60%'])).toEqual(simulate('hang-me-re', p, d, 42, STRATEGIES['đổi chỗ · 60%']));
  });
});
