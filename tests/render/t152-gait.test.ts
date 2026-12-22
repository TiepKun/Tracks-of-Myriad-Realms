import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  GaitClock,
  HERO_GAIT_MS,
  HERO_IDLE_KEYS,
  HERO_KEYS,
  PET_GAIT_MS,
  PET_KEYS,
  RUN_TRIM,
  gaitTotalMs,
  loopFrameAt,
} from '../../src/render/gait-defs';

// T-152. Bảng thời lượng/khóa của nhịp di chuyển T-151 C, đối chiếu các JSON của T-150.
const DIR = 'docs/art/proposals/T-150-hoat-anh-di-chuyen/';
const json = (f: string): Record<string, unknown> => JSON.parse(readFileSync(DIR + f, 'utf8')) as Record<string, unknown>;

interface Strip {
  frames: number;
  ms: number[];
  totalMs: number;
}

describe('T-152 bảng thời lượng', () => {
  const b = json('b-khung-nguoi.json') as Record<string, Strip>;
  const a = json('a-khung-pet.json') as { characters: Record<string, { actions: Record<string, Strip> }> };

  it('người khớp b-khung-nguoi.json (nam, nữ, cả -lt)', () => {
    for (const who of ['nam', 'nu']) {
      for (const sfx of ['', '-lt']) {
        for (const g of ['idle', 'di', 'chay'] as const) {
          const s = b[`b-${who}-${g}${sfx}`]!;
          expect(HERO_GAIT_MS[g]).toEqual(s.ms);
          expect(s.frames).toBe(HERO_GAIT_MS[g].length);
        }
      }
    }
    expect(gaitTotalMs(HERO_GAIT_MS.idle)).toBe(1020);
    expect(HERO_GAIT_MS.idle).toHaveLength(12);
    expect(gaitTotalMs(HERO_GAIT_MS.di)).toBe(480);
    expect(HERO_GAIT_MS.di).toHaveLength(16);
    expect(gaitTotalMs(HERO_GAIT_MS.chay)).toBe(360);
    expect(HERO_GAIT_MS.chay).toHaveLength(14);
  });

  it('pet khớp a-khung-pet.json', () => {
    for (const c of ['nam-o', 'oc', 'bo-den', 'cu-la-ban']) {
      for (const sfx of ['', '-lt']) {
        for (const g of ['idle', 'di'] as const) {
          expect(PET_GAIT_MS[g]).toEqual(a.characters[c]!.actions[g + sfx]!.ms);
        }
      }
    }
    expect(gaitTotalMs(PET_GAIT_MS.idle)).toBe(1020);
    expect(PET_GAIT_MS.idle).toHaveLength(12);
    expect(gaitTotalMs(PET_GAIT_MS.di)).toBe(600);
    expect(PET_GAIT_MS.di).toHaveLength(16);
  });

  it('loopFrameAt ở ranh giới khung', () => {
    const di = HERO_GAIT_MS.di;
    expect([0, 29, 30, 479, 480].map((t) => loopFrameAt(di, t))).toEqual([0, 0, 1, 15, 0]);
    const chay = HERO_GAIT_MS.chay;
    expect([90, 109, 110, 150, 359, 360].map((t) => loopFrameAt(chay, t))).toEqual([3, 3, 4, 6, 13, 0]);
    const pet = PET_GAIT_MS.di;
    expect([119, 120, 150, 599, 600].map((t) => loopFrameAt(pet, t))).toEqual([2, 3, 4, 15, 0]);
    expect([1019, 1020].map((t) => loopFrameAt(HERO_GAIT_MS.idle, t))).toEqual([11, 0]);
    expect(loopFrameAt(di, -5)).toBe(0);
  });
});

describe('T-152 khóa tư thế', () => {
  it('độ dài khóa người', () => {
    expect(HERO_KEYS.di).toHaveLength(16);
    expect(HERO_KEYS.chay).toHaveLength(14);
    expect(HERO_IDLE_KEYS).toHaveLength(12);
  });

  it('đối xứng nửa chu kỳ: tay đảo dấu, chân hai bên lệch nửa chu kỳ', () => {
    for (const [gait, half] of [['di', 8], ['chay', 7]] as const) {
      const k = HERO_KEYS[gait];
      for (let i = 0; i < half; i++) {
        expect(k[i + half]!.swing + k[i]!.swing).toBe(0);
        expect(k[i]!.farDx).toBe(k[i + half]!.nearDx);
        expect(k[i]!.nearDx).toBe(k[i + half]!.farDx);
        expect(k[i]!.farLift).toBe(k[i + half]!.nearLift);
      }
    }
  });

  it('chạy của Nữ được thu gọn so với Nam', () => {
    expect(RUN_TRIM.nu.stride).toBeLessThan(1);
    expect(RUN_TRIM.nu.lean).toBeLessThan(1);
    expect(RUN_TRIM.nam).toEqual({ stride: 1, lean: 1 });
  });

  it('khung nghỉ: idle khung 0 là nghỉ, và tư thế nghỉ thuần chiếm ≥ 510 ms (bảo vệ e2e t124)', () => {
    expect(HERO_IDLE_KEYS[0]).toEqual({ rise: 0, wrist: 0 });
    let rest = 0;
    HERO_IDLE_KEYS.forEach((k, i) => {
      if (k.rise === 0 && k.wrist === 0) rest += HERO_GAIT_MS.idle[i]!;
    });
    expect(rest).toBeGreaterThanOrEqual(510);
  });

  it('pet: mỗi kênh đủ 16 (đi) / 12 (idle) khung, idle khung 0 là nghỉ', () => {
    for (const [id, gaits] of Object.entries(PET_KEYS)) {
      for (const [g, n] of [['di', 16], ['idle', 12]] as const) {
        const ch = gaits[g];
        expect(Object.keys(ch).length, `${id}.${g}`).toBeGreaterThan(0);
        for (const [name, arr] of Object.entries(ch)) {
          expect(arr, `${id}.${g}.${name}`).toHaveLength(n);
        }
      }
      // Khung idle 0 trùng nghỉ: bù hằng số của kênh (bọ đèn lift/pulse, nấm ô bead) bằng khung đi 0 của chính kênh idle.
      for (const [name, arr] of Object.entries(gaits.idle)) {
        const base = id === 'bo-den' && name === 'lift' ? 3 : id === 'bo-den' && name === 'pulse' ? 1 : id === 'bo-den' && name === 'beat' ? 1 : name === 'bead' ? 4 : 0;
        expect(arr[0], `${id}.idle.${name}`).toBe(base);
      }
    }
  });
});

describe('T-152 GaitClock', () => {
  it('không phụ thuộc cách chia dt', () => {
    const a = new GaitClock(HERO_GAIT_MS);
    const b = new GaitClock(HERO_GAIT_MS);
    let ra = null;
    for (let i = 0; i < 48; i++) ra = a.tick(10, 'di');
    const rb = b.tick(480 - 1, 'di'); // cuối khung 15
    const rc = new GaitClock(HERO_GAIT_MS).tick(0, 'di');
    expect(ra).toEqual({ gait: 'di', frame: 0 }); // 480 ms quay về khung 0
    expect(rb).toEqual({ gait: 'di', frame: 15 });
    expect(rc).toEqual({ gait: 'di', frame: 0 });
    const x = new GaitClock(HERO_GAIT_MS);
    for (let i = 0; i < 25; i++) x.tick(10, 'di');
    expect(new GaitClock(HERO_GAIT_MS).tick(250, 'di')).toEqual(x.tick(0, 'di'));
  });

  it('đổi đi sang chạy giữ tỉ lệ pha; vào idle và ra null bắt đầu từ 0', () => {
    const c = new GaitClock(HERO_GAIT_MS);
    c.tick(240, 'di'); // khung 8/16
    expect(c.tick(0, 'chay')).toEqual({ gait: 'chay', frame: 7 }); // 180/360 -> khung 7/14
    expect(c.tick(10, null)).toBeNull();
    expect(c.tick(5, 'idle')).toEqual({ gait: 'idle', frame: 0 });
    c.tick(500, 'idle');
    expect(c.tick(0, 'di')?.frame).toBe(0);
  });

  it('pin ghim khung', () => {
    const c = new GaitClock(HERO_GAIT_MS);
    c.pin = 5;
    expect(c.tick(333, 'di')?.frame).toBe(5);
    c.pin = 99;
    expect(c.tick(10, 'chay')?.frame).toBe(13);
  });
});
